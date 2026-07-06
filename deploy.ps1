$server_ip = "8.137.167.163"
$server_user = "root"
$server_password = ""

$ErrorActionPreference = "Stop"

try {
    Write-Host "正在检查SSH连接..." -ForegroundColor Cyan
    
    $known_hosts_path = "$env:USERPROFILE\.ssh\known_hosts"
    if (Test-Path $known_hosts_path) {
        $content = Get-Content $known_hosts_path -Raw
        $content = $content -replace "$server_ip.*`n", ""
        Set-Content $known_hosts_path $content -NoNewline
    }
    
    Write-Host "步骤1: 连接服务器并检查环境" -ForegroundColor Green
    ssh -o StrictHostKeyChecking=no "$server_user@$server_ip" "echo 'Connected successfully' && uname -a && cat /etc/os-release"
    
    Write-Host "步骤2: 安装Docker和Docker Compose" -ForegroundColor Green
    ssh "$server_user@$server_ip" "curl -fsSL https://get.docker.com | bash"
    
    Write-Host "步骤3: 安装Docker Compose" -ForegroundColor Green
    ssh "$server_user@$server_ip" "sudo curl -L 'https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-$(uname -s)-$(uname -m)' -o /usr/local/bin/docker-compose && sudo chmod +x /usr/local/bin/docker-compose"
    
    Write-Host "步骤4: 启动Docker服务" -ForegroundColor Green
    ssh "$server_user@$server_ip" "sudo systemctl start docker && sudo systemctl enable docker"
    
    Write-Host "步骤5: 创建项目目录" -ForegroundColor Green
    ssh "$server_user@$server_ip" "mkdir -p /opt/railway-rockfall-detection"
    
    Write-Host "步骤6: 上传项目代码" -ForegroundColor Green
    scp -r "$PSScriptRoot\code" "$server_user@$server_ip:/opt/railway-rockfall-detection/"
    scp "$PSScriptRoot\docker-compose.yml" "$server_user@$server_ip:/opt/railway-rockfall-detection/"
    
    Write-Host "步骤7: 更新环境变量配置" -ForegroundColor Green
    ssh "$server_user@$server_ip" "echo 'VITE_API_URL=http://$server_ip:8000' > /opt/railway-rockfall-detection/code/client/.env.production"
    
    Write-Host "步骤8: 启动服务" -ForegroundColor Green
    ssh "$server_user@$server_ip" "cd /opt/railway-rockfall-detection && docker-compose up -d"
    
    Write-Host "步骤9: 验证服务状态" -ForegroundColor Green
    ssh "$server_user@$server_ip" "docker-compose ps"
    
    Write-Host ""
    Write-Host "部署完成！" -ForegroundColor Green
    Write-Host "前端页面: http://$server_ip" -ForegroundColor Cyan
    Write-Host "API文档: http://$server_ip:8000/api-docs" -ForegroundColor Cyan
    Write-Host "健康检查: http://$server_ip:8000/health" -ForegroundColor Cyan
}
catch {
    Write-Host "部署失败: $_" -ForegroundColor Red
    exit 1
}