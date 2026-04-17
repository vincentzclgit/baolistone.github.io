const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const Database = require('better-sqlite3');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bailistone-secret-key-2026';

// 中间件
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 确保上传目录存在
if (!fs.existsSync('./uploads')) {
    fs.mkdirSync('./uploads');
}

// 初始化数据库
const db = new Database('./data.db');

// 创建表
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        permissions TEXT DEFAULT '{}',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project TEXT NOT NULL,
        area TEXT,
        settlementDate TEXT,
        sales TEXT,
        boardQuantity REAL DEFAULT 0,
        boardAmount REAL DEFAULT 0,
        processingFee REAL DEFAULT 0,
        careFee REAL DEFAULT 0,
        installationFee REAL DEFAULT 0,
        auxiliaryFee REAL DEFAULT 0,
        transportFee REAL DEFAULT 0,
        totalAmount REAL DEFAULT 0,
        createdBy TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        companyName TEXT NOT NULL,
        contactPerson TEXT,
        phone TEXT,
        address TEXT,
        boardTypes TEXT DEFAULT '[]',
        boardPhotos TEXT DEFAULT '[]',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        supplierId INTEGER,
        supplierName TEXT,
        date TEXT,
        invoiceNo TEXT,
        boardType TEXT,
        area REAL,
        unit TEXT,
        price REAL,
        amount REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    
    CREATE TABLE IF NOT EXISTS board_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customerId INTEGER,
        name TEXT,
        quantity REAL,
        unit TEXT,
        price REAL,
        amount REAL,
        FOREIGN KEY (customerId) REFERENCES customers(id) ON DELETE CASCADE
    );
    
    CREATE TABLE IF NOT EXISTS craft_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customerId INTEGER,
        name TEXT,
        quantity REAL,
        unit TEXT,
        price REAL,
        amount REAL,
        FOREIGN KEY (customerId) REFERENCES customers(id) ON DELETE CASCADE
    );
`);

// 创建默认管理员账户
const adminExists = db.prepare('SELECT * FROM users WHERE username = ?').get('admin');
if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (username, password, role, permissions) VALUES (?, ?, ?, ?)').run(
        'admin',
        hashedPassword,
        'admin',
        JSON.stringify({
            viewCustomers: true,
            editCustomers: true,
            exportCustomers: true,
            viewSuppliers: true,
            editSuppliers: true,
            viewOrders: true,
            addOrders: true,
            exportData: true
        })
    );
    console.log('✅ 默认管理员账户已创建：admin / admin123');
}

// 文件上传配置
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// JWT 认证中间件
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: '未授权' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Token 无效' });
        req.user = user;
        next();
    });
}

// ========== 用户认证 API ==========

// 登录
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) return res.status(401).json({ error: '用户名或密码错误' });
    
    if (!bcrypt.compareSync(password, user.password)) {
        return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const token = jwt.sign(
        { id: user.id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: '7d' }
    );
    
    res.json({
        token,
        user: {
            id: user.id,
            username: user.username,
            role: user.role,
            permissions: JSON.parse(user.permissions)
        }
    });
});

// 获取用户列表（仅管理员）
app.get('/api/users', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '无权限' });
    
    const users = db.prepare('SELECT id, username, role, created_at FROM users').all();
    res.json(users);
});

// 创建用户（仅管理员）
app.post('/api/users', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '无权限' });
    
    const { username, password, role, permissions } = req.body;
    
    try {
        const hashedPassword = bcrypt.hashSync(password, 10);
        const result = db.prepare(
            'INSERT INTO users (username, password, role, permissions) VALUES (?, ?, ?, ?)'
        ).run(username, hashedPassword, role || 'user', JSON.stringify(permissions || {}));
        
        res.json({ id: result.lastInsertRowid, username, role });
    } catch (error) {
        res.status(400).json({ error: '用户名已存在' });
    }
});

// 更新用户权限（仅管理员）
app.put('/api/users/:id/permissions', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '无权限' });
    
    const { id } = req.params;
    const { permissions } = req.body;
    
    db.prepare('UPDATE users SET permissions = ? WHERE id = ?').run(
        JSON.stringify(permissions),
        id
    );
    
    res.json({ success: true });
});

// 删除用户（仅管理员）
app.delete('/api/users/:id', authenticateToken, (req, res) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: '无权限' });
    
    const { id } = req.params;
    if (parseInt(id) === req.user.id) return res.status(400).json({ error: '不能删除自己' });
    
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ success: true });
});

// ========== 客户 API ==========

// 获取客户列表
app.get('/api/customers', authenticateToken, (req, res) => {
    const customers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all();
    res.json(customers);
});

// 创建客户
app.post('/api/customers', authenticateToken, (req, res) => {
    const {
        project, area, settlementDate, sales,
        boardQuantity, boardAmount,
        processingFee, careFee, installationFee, auxiliaryFee, transportFee,
        totalAmount, boardItems, craftItems
    } = req.body;
    
    const result = db.prepare(`
        INSERT INTO customers (
            project, area, settlementDate, sales,
            boardQuantity, boardAmount,
            processingFee, careFee, installationFee, auxiliaryFee, transportFee,
            totalAmount, createdBy
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        project, area, settlementDate, sales,
        boardQuantity || 0, boardAmount || 0,
        processingFee || 0, careFee || 0, installationFee || 0, auxiliaryFee || 0, transportFee || 0,
        totalAmount || 0,
        req.user.username
    );
    
    const customerId = result.lastInsertRowid;
    
    // 保存板材明细
    if (boardItems && boardItems.length > 0) {
        const stmt = db.prepare('INSERT INTO board_items (customerId, name, quantity, unit, price, amount) VALUES (?, ?, ?, ?, ?, ?)');
        boardItems.forEach(item => {
            stmt.run(customerId, item.name, item.quantity, item.unit, item.price, item.amount);
        });
    }
    
    // 保存工艺明细
    if (craftItems && craftItems.length > 0) {
        const stmt = db.prepare('INSERT INTO craft_items (customerId, name, quantity, unit, price, amount) VALUES (?, ?, ?, ?, ?, ?)');
        craftItems.forEach(item => {
            stmt.run(customerId, item.name, item.quantity, item.unit, item.price, item.amount);
        });
    }
    
    res.json({ id: customerId, success: true });
});

// 更新客户
app.put('/api/customers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const {
        project, area, settlementDate, sales,
        boardQuantity, boardAmount,
        processingFee, careFee, installationFee, auxiliaryFee, transportFee,
        totalAmount
    } = req.body;
    
    db.prepare(`
        UPDATE customers SET
            project = ?, area = ?, settlementDate = ?, sales = ?,
            boardQuantity = ?, boardAmount = ?,
            processingFee = ?, careFee = ?, installationFee = ?, auxiliaryFee = ?, transportFee = ?,
            totalAmount = ?
        WHERE id = ?
    `).run(
        project, area, settlementDate, sales,
        boardQuantity || 0, boardAmount || 0,
        processingFee || 0, careFee || 0, installationFee || 0, auxiliaryFee || 0, transportFee || 0,
        totalAmount || 0,
        id
    );
    
    res.json({ success: true });
});

// 删除客户
app.delete('/api/customers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM customers WHERE id = ?').run(id);
    res.json({ success: true });
});

// 批量删除客户
app.delete('/api/customers', authenticateToken, (req, res) => {
    db.prepare('DELETE FROM customers').run();
    res.json({ success: true });
});

// ========== 供应商 API ==========

// 获取供应商列表
app.get('/api/suppliers', authenticateToken, (req, res) => {
    const suppliers = db.prepare('SELECT * FROM suppliers ORDER BY created_at DESC').all();
    res.json(suppliers);
});

// 创建供应商
app.post('/api/suppliers', authenticateToken, (req, res) => {
    const { companyName, contactPerson, phone, address, boardTypes, boardPhotos } = req.body;
    
    const result = db.prepare(
        'INSERT INTO suppliers (companyName, contactPerson, phone, address, boardTypes, boardPhotos) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
        companyName, contactPerson, phone, address,
        JSON.stringify(boardTypes || []),
        JSON.stringify(boardPhotos || [])
    );
    
    res.json({ id: result.lastInsertRowid, success: true });
});

// 更新供应商
app.put('/api/suppliers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { companyName, contactPerson, phone, address, boardTypes, boardPhotos } = req.body;
    
    db.prepare(`
        UPDATE suppliers SET
            companyName = ?, contactPerson = ?, phone = ?, address = ?,
            boardTypes = ?, boardPhotos = ?
        WHERE id = ?
    `).run(
        companyName, contactPerson, phone, address,
        JSON.stringify(boardTypes || []),
        JSON.stringify(boardPhotos || []),
        id
    );
    
    res.json({ success: true });
});

// 删除供应商
app.delete('/api/suppliers/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
    res.json({ success: true });
});

// 批量删除供应商
app.delete('/api/suppliers', authenticateToken, (req, res) => {
    db.prepare('DELETE FROM suppliers').run();
    res.json({ success: true });
});

// 上传供应商图片
app.post('/api/suppliers/upload', authenticateToken, upload.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: '未选择文件' });
    
    const photoUrl = `/uploads/${req.file.filename}`;
    res.json({ url: photoUrl });
});

// ========== 进货记录 API ==========

// 获取进货记录
app.get('/api/orders', authenticateToken, (req, res) => {
    const orders = db.prepare('SELECT * FROM orders ORDER BY date DESC').all();
    res.json(orders);
});

// 创建进货记录
app.post('/api/orders', authenticateToken, (req, res) => {
    const { supplierId, supplierName, date, invoiceNo, boardType, area, unit, price, amount } = req.body;
    
    db.prepare(`
        INSERT INTO orders (supplierId, supplierName, date, invoiceNo, boardType, area, unit, price, amount)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(supplierId, supplierName, date, invoiceNo, boardType, area, unit, price, amount);
    
    res.json({ success: true });
});

// 删除进货记录
app.delete('/api/orders/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    db.prepare('DELETE FROM orders WHERE id = ?').run(id);
    res.json({ success: true });
});

// ========== 统计 API ==========

// 获取统计数据
app.get('/api/stats', authenticateToken, (req, res) => {
    const stats = {
        customers: db.prepare('SELECT COUNT(*) as count, SUM(totalAmount) as total FROM customers').get(),
        suppliers: db.prepare('SELECT COUNT(*) as count FROM suppliers').get(),
        orders: db.prepare('SELECT COUNT(*) as count, SUM(amount) as total FROM orders').get()
    };
    res.json(stats);
});

// 启动服务器
app.listen(PORT, '0.0.0.0', () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 客户与供应商管理系统 - 云端版                         ║
║                                                           ║
║   服务器已启动：http://localhost:${PORT}                   ║
║   数据库：./data.db                                       ║
║                                                           ║
║   默认管理员：admin / admin123                            ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
});
