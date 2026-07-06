import paramiko
import os
import time
import zipfile
import io

SERVER_IP = "8.137.167.163"
SERVER_USER = "root"
SERVER_PASSWORD = ""
LOCAL_PROJECT_PATH = os.path.dirname(os.path.abspath(__file__))

def create_ssh_client():
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(SERVER_IP, username=SERVER_USER, password=SERVER_PASSWORD, timeout=30)
    return client

def execute_command(client, command, description="", timeout=120):
    print(f"\n{'='*60}")
    print(f"执行: {description}")
    print(f"命令: {command}")
    print("-"*60)
    
    stdin, stdout, stderr = client.exec_command(command, timeout=timeout)
    stdout.channel.set_combine_stderr(True)
    output = stdout.read().decode('utf-8', errors='ignore')
    exit_status = stdout.channel.recv_exit_status()
    
    print(output[-3000:] if len(output) > 3000 else output)
    
    if exit_status != 0:
        print(f"命令执行失败，退出码: {exit_status}")
        return False
    
    return True

def upload_file(client, local_path, remote_path):
    print(f"上传: {local_path} -> {remote_path}")
    sftp = client.open_sftp()
    sftp.put(local_path, remote_path)
    sftp.close()

def upload_directory(client, local_dir, remote_dir):
    print(f"上传目录: {local_dir} -> {remote_dir}")
    sftp = client.open_sftp()
    
    def upload_files(local_path, remote_path):
        try:
            sftp.stat(remote_path)
        except FileNotFoundError:
            sftp.mkdir(remote_path)
        
        for item in os.listdir(local_path):
            local_item = os.path.join(local_path, item)
            remote_item = os.path.join(remote_path, item)
            
            if os.path.isfile(local_item):
                print(f"上传文件: {item}")
                sftp.put(local_item, remote_item)
            elif os.path.isdir(local_item):
                upload_files(local_item, remote_item)
    
    upload_files(local_dir, remote_dir)
    sftp.close()

def main():
    print("="*60)
    print("铁路落石检测系统 - 阿里云部署脚本")
    print("="*60)
    
    try:
        client = create_ssh_client()
        print("SSH连接成功")
        
        execute_command(client, "mkdir -p /opt/railway-rockfall-detection", "创建项目目录")
        
        execute_command(client, "yum install -y nodejs nginx", "安装Node.js和Nginx", timeout=300)
        
        execute_command(client, "npm install -g pm2", "安装PM2", timeout=120)
        
        server_dir = os.path.join(LOCAL_PROJECT_PATH, "code", "server")
        upload_directory(client, server_dir, "/opt/railway-rockfall-detection/server")
        
        execute_command(client, "cd /opt/railway-rockfall-detection/server && npm install --only=production", "安装服务端依赖", timeout=300)
        
        client_dist_dir = os.path.join(LOCAL_PROJECT_PATH, "code", "client", "dist")
        execute_command(client, "mkdir -p /opt/railway-rockfall-detection/client", "创建客户端目录")
        upload_directory(client, client_dist_dir, "/opt/railway-rockfall-detection/client")
        
        nginx_conf = f"""
events {{
    worker_connections 1024;
}}

http {{
    include       /etc/nginx/mime.types;
    default_type  application/octet-stream;

    server {{
        listen 80;
        server_name {SERVER_IP};

        root /opt/railway-rockfall-detection/client;
        index index.html;

        location / {{
            try_files $uri $uri/ /index.html;
        }}

        location /api/ {{
            proxy_pass http://127.0.0.1:8000/api/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }}

        location /socket.io/ {{
            proxy_pass http://127.0.0.1:8000/socket.io/;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
        }}
    }}
}}
"""
        
        sftp = client.open_sftp()
        with sftp.file('/etc/nginx/nginx.conf', 'w') as f:
            f.write(nginx_conf)
        sftp.close()
        print("Nginx配置已更新")
        
        execute_command(client, "systemctl start nginx && systemctl enable nginx", "启动Nginx")
        
        execute_command(client, f"echo 'VITE_API_URL=http://{SERVER_IP}:8000' > /opt/railway-rockfall-detection/server/.env", "更新环境变量")
        
        execute_command(client, "cd /opt/railway-rockfall-detection/server && pm2 start app.js --name rockfall-server", "启动服务端")
        
        time.sleep(5)
        
        execute_command(client, "pm2 status", "检查PM2状态")
        
        execute_command(client, "curl -s http://localhost:8000/health", "健康检查")
        
        client.close()
        
        print("\n" + "="*60)
        print("部署完成！")
        print("="*60)
        print(f"前端页面: http://{SERVER_IP}")
        print(f"API文档: http://{SERVER_IP}:8000/api-docs")
        print(f"健康检查: http://{SERVER_IP}:8000/health")
        
    except Exception as e:
        print(f"\n部署失败: {str(e)}")
        import traceback
        traceback.print_exc()
        exit(1)

if __name__ == "__main__":
    main()