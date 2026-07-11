# 第三方软件与课程材料说明

本文件用于说明发行环境中涉及的第三方软件和课程材料，不替代各项目随附的正式许可证，也不构成法律意见。

## CS:APP Bomb Lab

Bomb Lab 及 `bomb.tar` 是 Carnegie Mellon University CS:APP 课程材料，不属于本项目源码。

- 本仓库不提交或再分发 `bomb.tar`、Bomb 可执行文件或解包内容。
- `scripts/prepare-bomb.ps1` 和 `scripts/prepare-bomb.sh` 可以由用户指定 `BOMB_ARCHIVE`，或从 `http://csapp.cs.cmu.edu/3e/bomb.tar` 获取公开课程包。
- 用户应自行确认其课程、学校和材料提供方允许的使用方式，并遵守学术诚信要求。

## 容器基础软件

发行镜像基于 Debian 的官方 Node.js 容器镜像，并通过 Debian 软件包安装 GDB、GNU Binutils、GNU Coreutils、util-linux、tini 和 CA certificates。这些软件分别受其上游许可证约束；不同包或包内文件可能采用不同许可证。

容器内可在以下位置查看 Debian 随包提供的准确版权与许可证文本：

```text
/usr/share/doc/nodejs/copyright
/usr/share/doc/gdb/copyright
/usr/share/doc/binutils/copyright
/usr/share/doc/coreutils/copyright
/usr/share/doc/util-linux/copyright
/usr/share/doc/tini/copyright
```

也可以用下面的命令读取某个文件：

```sh
docker compose exec app sh -lc 'cat /usr/share/doc/gdb/copyright'
```

## Node.js 依赖

前端和服务端使用的 npm 依赖记录在 `package.json` 与 `package-lock.json` 中。依赖仍受各自许可证约束，安装后的许可证文件通常位于镜像的 `/app/node_modules/<package>/` 目录。

构建镜像时会执行 `npm prune --omit=dev`，因此生产镜像只保留运行所需依赖；开发依赖仍会在构建阶段使用。

## 项目自身代码

除第三方软件和课程材料外，本项目自身代码按仓库顶层 [LICENSE](LICENSE) 中的 MIT License 授权。
