---
title: 在Windows10上使用Vmware和virtualbox请关闭微软的虚拟化功能
date: 2020-12-20T06:50:31+08:00
updated: 2020-12-20T06:50:31+08:00
---
微软的Virtual Machine Platform现在极其不成熟，除了HyperV和HyperV Platform之外，其它的虚拟机软件都会因此产生错误。为了正常使用虚拟机，需要关闭三项功能：

Virtual Machine Platform

HyperV

Windows Hypervisor Platform

默认情况下这三个是关闭的，但是我之前手贱尝试打开了，导致虚拟机用起来出知名问题。折腾了一会，三个都关闭才能让虚拟机软件恢复正常使用。
