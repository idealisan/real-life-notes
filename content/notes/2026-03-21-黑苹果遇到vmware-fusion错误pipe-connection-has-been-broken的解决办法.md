---
title: 黑苹果遇到vmware fusion错误pipe connection has been broken的解决办法
date: 2026-03-21T20:19:16+08:00
updated: 2026-03-21T20:19:16+08:00
---
其实是某次更换了EFI后出现了问题，全网几乎没有人讨论，最终在CSDN论坛上看到2025年的讨论，解决办法是把EFI里边的config.plist立的boot-arg下面的AMFI：80这一条删掉就好了。
