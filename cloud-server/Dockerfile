FROM node:18

WORKDIR /app

# 复制 package.json
COPY package.json ./

# 安装依赖（使用国内镜像源）
RUN npm config set registry https://registry.npmmirror.com && npm install --production

# 复制应用代码
COPY . .

# 创建数据目录
RUN mkdir -p uploads

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["node", "server.js"]
