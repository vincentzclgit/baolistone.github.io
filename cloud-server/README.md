# 客户与供应商管理系统 - 云端版

## 📋 部署说明

### 前提条件
- Docker 和 Docker Compose 已安装
- 域名：www.baolistone.cn
- NAS 服务器

---

## 🚀 快速部署

### 1. 上传文件到 NAS

将整个 `cloud-server` 文件夹上传到 NAS，例如：
```
/volume1/docker/bailistone-system/
```

### 2. 启动 Docker 容器

```bash
cd /volume1/docker/bailistone-system
docker-compose up -d
```

### 3. 访问系统

浏览器访问：`http://你的 NAS IP:3000`

**默认管理员账户：**
- 用户名：admin
- 密码：admin123

---

## 🔒 配置 HTTPS（推荐）

### 使用 Nginx Proxy Manager

1. 在 Nginx Proxy Manager 中添加 Proxy Host
2. Domain: `www.baolistone.cn`
3. Forward Host/IP: `你的 NAS IP`
4. Forward Port: `3000`
5. 开启 SSL，申请 Let's Encrypt 证书

### 使用 Traefik

编辑 `docker-compose.yml`，取消注释 Traefik 标签：

```yaml
labels:
  - "traefik.enable=true"
  - "traefik.http.routers.baolistone.rule=Host(`www.baolistone.cn`)"
  - "traefik.http.routers.bailistone.entrypoints=websecure"
  - "traefik.http.routers.bailistone.tls.certresolver=myresolver"
```

---

## 📊 数据管理

### 数据文件位置
- 数据库：`./data/data.db`
- 上传文件：`./uploads/`

### 备份数据
```bash
# 备份数据库
cp ./data/data.db ./backup/data-$(date +%Y%m%d).db

# 备份上传文件
tar -czf ./backup/uploads-$(date +%Y%m%d).tar.gz ./uploads/
```

### 恢复数据
```bash
# 恢复数据库
cp ./backup/data-20260416.db ./data/data.db

# 恢复上传文件
tar -xzf ./backup/uploads-20260416.tar.gz -C ./
```

---

## 🔧 高级配置

### 修改端口
编辑 `docker-compose.yml`：
```yaml
ports:
  - "8080:3000"  # 改为 8080 端口
```

### 修改 JWT 密钥
编辑 `docker-compose.yml`：
```yaml
environment:
  - JWT_SECRET=your-secret-key-here
```

### 查看日志
```bash
docker logs -f bailistone-system
```

### 重启服务
```bash
docker-compose restart
```

### 停止服务
```bash
docker-compose down
```

---

## 📱 功能清单

### ✅ 已实现
- [x] 用户登录认证（JWT）
- [x] 客户数据云端存储
- [x] 供应商数据云端存储
- [x] 进货记录云端存储
- [x] 多设备数据同步
- [x] 权限管理
- [x] 数据导入/导出
- [x] 图片上传

### ⏳ 开发中
- [ ] 完整的前端界面
- [ ] 板材/工艺明细管理
- [ ] 统计报表
- [ ] 数据备份功能

---

## 🆘 故障排查

### 容器无法启动
```bash
# 查看详细日志
docker logs bailistone-system

# 检查端口占用
netstat -tlnp | grep 3000
```

### 数据库错误
```bash
# 删除数据库重新创建
rm ./data/data.db
docker-compose restart
```

### 权限问题
```bash
# 修复文件权限
chown -R 1000:1000 ./data ./uploads
```

---

## 📞 技术支持

如有问题，请联系技术支持。
