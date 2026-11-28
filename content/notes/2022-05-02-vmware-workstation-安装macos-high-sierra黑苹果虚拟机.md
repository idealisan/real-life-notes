---
title: VMware workstation 安装macOS High Sierra黑苹果虚拟机
date: 2022-05-02T22:41:34+08:00
updated: 2022-05-02T22:41:34+08:00
---
VMware workstation版本信息：

VMware® Workstation 15 Pro 15.0.2 build-10952284

使用github上的unlocker版本信息：

DrDonk/unlocker [Releases](https://github.com/DrDonk/unlocker/releases) [v4.1.3](https://github.com/DrDonk/unlocker/releases/tag/v4.1.3)

使用的macos镜像文件链接：

下载页面是：[https://archive.org/details/MacOSXHighSierra10.13](https://archive.org/details/MacOSXHighSierra10.13)

直接下载链接是：[https://archive.org/download/MacOSXHighSierra10.13/macOS%20HighSierra%2010.13.iso](https://archive.org/download/MacOSXHighSierra10.13/macOS%20HighSierra%2010.13.iso)

安装时的注意事项

1.实用工具/磁盘管理看不到虚拟磁盘

此时需要在磁盘管理工具的左侧‘查看’下拉列表里选择所有设备，就可以看到等待使用的磁盘了，抹掉成APFS格式即可。

2.安装程序会报错：“**安装macOS** xxxx”应用程序副本**已损坏**，**不能用来安装macOS**

在菜单栏找到终端程序，设置时间即可。不同的macos版本使用的时间不一样，这里的版本使用的终端命令为： **date 122014102015.30**

3.安装vmware tools

在系统中弹出安装磁盘，然后再菜单里选择安装tools即可。

4.使用Beamoff稍微加快一点系统响应速度

网上下载Beamoff，双击打开会闪一个窗口，不用担心，就是这样的。可以吧Beamoff添加到用户的登录项中，自动每次打开一下就可以了。

5.在辅助访问功能中减少动态效果和模糊效果。

6.这个版本的系统对应的Xcode

High Sierra能够使用的最新版XCode是9，不能使用XCode10或者更新版本。可以在这里下载[https://developer.apple.com/download/all/?q=xcode%209.](https://developer.apple.com/download/all/?q=xcode%209.)
