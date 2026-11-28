---
title: Tensoflow使用Sequential搭建神经网络
date: 2020-11-05T02:35:41+08:00
updated: 2020-11-05T02:35:41+08:00
draft: true
---
大致分为六个步骤：

1. Import导入所需要的模块
2. 导入数据集，分为train数据集和test数据集，各自包含样本和标签
3. 在Sequential中描述网络层次结构
4. 在compile中配置优化器、损失函数等
5. 在fit中投入数据集合batch训练
6. 使用summary得到训练结果
