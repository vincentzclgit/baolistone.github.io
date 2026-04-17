#!/bin/bash

# 客户与供应商管理系统 - 一键部署脚本
# 适用于阿里云 Ubuntu/CentOS 服务器

echo "╔═══════════════════════════════════════════════════════════╗"
echo "║                                                           ║"
echo "║   🚀 客户与供应商管理系统 - 一键部署脚本                  ║"
echo "║                                                           ║"
echo "╚═══════════════════════════════════════════════════════════╝"

# 检查是否以 root 运行
if [ "$EUID" -ne 0 ]; then 
  echo "❌ 请使用 sudo 运行：sudo bash deploy.sh"
  exit 1
fi

echo ""
echo "📦 步骤 1/6: 更新系统..."
apt update -y || yum update -y

echo ""
echo "📦 步骤 2/6: 安装 Node.js..."
# 安装 Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs || yum install -y nodejs

echo ""
echo "📦 步骤 3/6: 安装 PM2（进程管理器）..."
npm install -g pm2

echo ""
echo "📦 步骤 4/6: 创建应用目录..."
mkdir -p /var/www/baolistone-system
cd /var/www/baolistone-system

echo ""
echo "📦 步骤 5/6: 下载应用文件..."
# 这里需要从你的文件源下载，暂时跳过
echo "⚠️ 请手动上传文件到 /var/www/baolistone-system"
echo "   需要上传的文件："
echo "   - server.js"
echo "   - package.json"
echo "   - public/index.html"

echo ""
echo "📦 步骤 6/6: 安装依赖并启动..."
npm config set registry https://registry.npmmirror.com
npm install --production

# 启动应用
pm2 start server.js --name baolistone-system
pm2 save
pm2 startup

echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║                                                           ║"
echo "║   ✅ 部署完成！                                           ║"
echo "║                                                           ║"
echo "║   访问地址：http://你的服务器 IP:3000                     ║"
echo "║                                                           ║"
echo "║   默认管理员：admin / admin123                            ║"
echo "║                                                           ║"
echo "║   常用命令：                                              ║"
echo "║   查看状态：pm2 status                                    ║"
echo "║   查看日志：pm2 logs baolistone-system                    ║"
echo "║   重启服务：pm2 restart baolistone-system                 ║"
echo "║   停止服务：pm2 stop baolistone-system                    ║"
echo "║                                                           ║"
echo "╚═══════════════════════════════════════════════════════════╝"
