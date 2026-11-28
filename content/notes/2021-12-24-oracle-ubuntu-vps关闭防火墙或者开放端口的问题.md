---
title: Oracle Ubuntu VPS关闭防火墙或者开放端口的问题
date: 2021-12-24T04:28:34+08:00
updated: 2021-12-24T04:28:34+08:00
---
除了在网页上的网络策略中设置允许进站之外，还需要帧对这个经过定制的ubuntu系统改造一番。首先，关闭iptable的一些设置。

sudo iptables -P INPUT ACCEPT  
sudo iptables -P FORWARD ACCEPT  
sudo iptables -P OUTPUT ACCEPT  
sudo iptables -F

然后删除这个导致问题的烦人的东西

sudo apt-get purge netfilter-persistent

接下来就可以使用ufw自如地管理防火墙了。

另一个问题，ARM的VPS始终无法用ssh连接，端口能够检测到通的，用另一台AMD的VPS连接可以，两个在同一个局域网，但是真正远程用SSH或者XShell连不上，报错

Socket error Event: 32 Error: 10053. 
Connection closing…Socket close.

Connection closed by foreign host.

索性尝试一下改成debian，尝试搞个没有被oracle修改的系统。

甲骨文云 / Oracle Cloud 新配额 ARM 实例用萌咖大佬的脚本无法 DD，不过在 LOC 上看到了 DD Debian 10 的方法，转了过来

**\# 登录名：root，密码：passwd123456，可自行修改**

curl -fLO https://raw.githubusercontent.com/bohanyang/debi/master/debi.sh && chmod a+rx debi.sh && sudo ./debi.sh --architecture arm64 --user root --password passwd123456

**\# 执行后，重启，开始 DD Debian 10**

sudo shutdown -r now

实测DD成debian系统也不行，依然是这个该错误，怀疑是给ARM这个VPS分配的临时IP地址有问题，不是VPS内的系统能解决的。
