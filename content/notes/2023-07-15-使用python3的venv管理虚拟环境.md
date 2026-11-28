---
title: 使用python3的venv管理虚拟环境
date: 2023-07-15T18:01:48+08:00
updated: 2023-07-15T18:01:48+08:00
---
一直以来，我使用的是conda来管理python的虚拟环境，因为我一直没学会使用venv。如今， 我遇到一个问题，那就是在我的安卓手机上使用linux环境的时候conda不能在其中正常的使用安装。这个时候我就想到了使用venv。

这里记录一下最基本的创建和使用venv虚拟环境的方法。

以linux命令为例。

```
#creat a vent environment named myenv at current directory
python3 -m venv myenv
#activate 
source myenv/bin/activate
#deactivate
deactivate
```

无聊的配图：
