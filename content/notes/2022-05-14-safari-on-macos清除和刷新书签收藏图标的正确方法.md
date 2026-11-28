---
title: Safari on macOS清除和刷新书签收藏图标的正确方法
date: 2022-05-14T22:46:49+08:00
updated: 2022-05-14T22:46:49+08:00
---
1.退出Safari

2.在finder中打开～/Library/Safari/Touch Icons Cache文件夹，删除其中的所有文件

3.重新打开Safari，等待Safari下载新的图标

注意这里删除的是Touch Icons Cache文件夹中的内容，而不是Favicon Cache中的内容，实际上收藏夹中显示的那么大个的图标是苹果制定的touch icon图像，而不是传统的favicon。
