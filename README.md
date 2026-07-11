# Bomb Lab Docker 版

这是一个在本机浏览器中运行的 CS:APP Bomb Lab 学习环境。应用、Bomb 程序和 GDB 都运行在同一个 Debian Linux 容器中；浏览器只通过本机地址 `http://127.0.0.1:8080` 访问它。

## Windows 快速开始

开始前请安装并启动 Docker Desktop，并确认它正在使用 Linux 容器。

1. 双击 `start.bat`。
2. 第一次启动会准备 Bomb、构建镜像，通常需要几分钟。
3. 健康检查通过后，脚本会自动打开浏览器。

以后仍然双击 `start.bat` 即可。应用地址固定为：

```text
http://127.0.0.1:8080
```

Bomb 文件不会提交到 Git。首次运行时，准备脚本会从 CS:APP 官方地址下载 `bomb.tar` 到 `lab/bomb.tar`，并校验已知 SHA-256；已有且有效的文件会直接复用。

## 使用自己的 Bomb 压缩包

如果课程提供了单独的 `bomb.tar`，请在启动前设置 `BOMB_ARCHIVE`。脚本会优先复制这个文件，并覆盖 `lab/bomb.tar`。

PowerShell 示例：

```powershell
$env:BOMB_ARCHIVE = "D:\Downloads\bomb.tar"
.\start.bat
```

命令提示符示例：

```bat
set BOMB_ARCHIVE=D:\Downloads\bomb.tar
start.bat
```

压缩包中必须存在 `bomb/bomb`。准备脚本会在构建前检查压缩包，损坏或结构不符时会停止并给出错误。

## 日常操作

| 文件 | 用途 |
| --- | --- |
| `start.bat` | 检查 Docker，准备 Bomb，构建并启动；健康后打开浏览器 |
| `stop.bat` | 停止并删除当前容器，保留镜像和 Bomb 压缩包 |
| `update.bat` | 拉取较新的基础镜像，重建并重新启动 |
| `reset.bat` | 删除当前容器和本地应用镜像，无缓存重建并启动 |

`reset.bat` 不会删除 `lab/bomb.tar`。如果确实需要重新下载官方 Bomb，请先停止应用，再手动删除该文件，然后运行 `start.bat`。

## macOS 与 Linux

需要 Docker、Docker Compose v2、`tar`，以及用于下载的 `curl` 或 `wget`。Apple 芯片和 ARM Linux 会通过 Docker 运行 `linux/amd64` 镜像，构建和启动可能更慢。

```sh
sh scripts/start.sh
sh scripts/stop.sh
sh scripts/update.sh
sh scripts/reset.sh
```

使用自己的压缩包：

```sh
BOMB_ARCHIVE="$HOME/Downloads/bomb.tar" sh scripts/start.sh
```

## 运行方式与安全边界

- 只有一个 Node 生产容器，没有单独的开发服务器或数据库。
- 运行环境是 Debian/glibc，并固定为 `linux/amd64`，与官方 Bomb 二进制格式匹配。
- 镜像包含 `gdb`、`binutils`、`coreutils`、`util-linux` 和 `tini`。
- Compose 只发布 `127.0.0.1:8080`，不会监听局域网地址。
- 容器使用只读根文件系统、非 root 用户、进程数/内存/CPU 上限，并丢弃其他 Linux capabilities。
- 容器丢弃全部 Linux capabilities，并保留 Docker 默认 seccomp。GDB 只调试它自己启动的子进程；不要把这个容器改成公网服务，也不要在其中运行不可信程序。
- 服务端口只发布到宿主机回环地址。容器仍使用 Docker 默认桥接网络，因此不要在 GDB 中执行来源不明的命令。
- `/tmp` 是临时内存文件系统；停止并删除容器后，其中的临时内容会消失。

## 手动命令

在项目目录中也可以直接运行：

```powershell
.\scripts\prepare-bomb.ps1
docker compose build
docker compose up -d
docker compose ps
docker compose logs -f app
docker compose down
```

健康状态可以通过下面的地址查看：

```text
http://127.0.0.1:8080/api/health
```

返回 HTTP 200 且 JSON 中 `ready` 为 `true`，才表示 Bomb、GDB、`objdump`、`stdbuf` 和 `script` 都已经可用。

自动化或排查时，可以禁止启动脚本打开浏览器：

```powershell
.\start.bat -NoBrowser
```

## 开发与验证

需要 Node.js 24 和正在运行的 Docker Desktop：

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd run smoke
docker compose config -q
```

`npm run smoke` 会依次验证真实 Bomb 启停、GDB 断点与寄存器读取，以及 WebSocket Origin、单控制器和二进制消息边界。

## 常见问题

### 提示 Docker 没有运行

先打开 Docker Desktop，等状态变为 Running，再重新双击脚本。仅安装 Docker Desktop 但没有启动引擎是不够的。

### 端口 8080 已被占用

停止占用该端口的程序，或编辑 `compose.yaml` 中端口映射左侧的 `8080`。修改后浏览器地址也要使用新端口。

### Bomb 下载失败

官方地址使用 HTTP，部分校园网、代理或安全软件可能阻止访问。可以在浏览器或其他网络环境下载 `http://csapp.cs.cmu.edu/3e/bomb.tar`，然后通过 `BOMB_ARCHIVE` 指定本地文件。

### 启动后健康检查失败

脚本会自动显示最近的容器日志。也可以手动运行：

```powershell
docker compose ps
docker compose logs --tail 100 app
```

常见原因是 Bomb 压缩包结构不正确、Docker Desktop 分配的内存不足，或主机不支持/未启用 amd64 模拟。

## 课程材料与许可证

Bomb Lab 课程材料不属于本项目，也不会随 Git 仓库分发。请遵守所在课程的学术诚信和材料使用规则。项目自身代码使用 MIT License，第三方软件与材料说明见 [LICENSE-NOTICE.md](LICENSE-NOTICE.md)。
