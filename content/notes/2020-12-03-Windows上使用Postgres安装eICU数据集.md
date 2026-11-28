---
title: Windows上使用Postgres安装eICU数据集
date: 2020-12-03T03:25:40+08:00
updated: 2020-12-03T03:25:40+08:00
draft: true
---
首先要下载eICU数据集，此处略过下载过程。

官网提供了导入csv的说明，但是几十张表自己导入无论怎么办都还是挺麻烦，而且容易出错，所以我还是找到了未在官网列出但在代码仓库里存在的自动导入的脚本。

确保数据集正确

我得到的数据集如下

\-rwxrwxrwx 1 chengza chengza 2542 Apr 15 2019 LICENSE.txt

\-rwxrwxrwx 1 chengza chengza 2710 Apr 15 2019 SHA256SUMS.txt

\-rwxrwxrwx 1 chengza chengza 12219967 Mar 19 2019 admissionDrug.csv.gz

\-rwxrwxrwx 1 chengza chengza 7619661 Mar 19 2019 admissionDx.csv.gz

\-rwxrwxrwx 1 chengza chengza 4709547 Mar 19 2019 allergy.csv.gz

\-rwxrwxrwx 1 chengza chengza 5088306 Mar 19 2019 apacheApsVar.csv.gz

\-rwxrwxrwx 1 chengza chengza 17312631 Mar 19 2019 apachePatientResult.csv.gz

\-rwxrwxrwx 1 chengza chengza 3864665 Mar 19 2019 apachePredVar.csv.gz

\-rwxrwxrwx 1 chengza chengza 4440126 Mar 19 2019 carePlanCareProvider.csv.gz

\-rwxrwxrwx 1 chengza chengza 15374 Mar 19 2019 carePlanEOL.csv.gz

\-rwxrwxrwx 1 chengza chengza 30851994 Mar 19 2019 carePlanGeneral.csv.gz

\-rwxrwxrwx 1 chengza chengza 4120271 Mar 19 2019 carePlanGoal.csv.gz

\-rwxrwxrwx 1 chengza chengza 80468 Mar 19 2019 carePlanInfectiousDisease.csv.gz

\-rwxrwxrwx 1 chengza chengza 14858 Mar 19 2019 customLab.csv.gz

\-rwxrwxrwx 1 chengza chengza 35218518 Mar 19 2019 diagnosis.csv.gz

\-rwxrwxrwx 1 chengza chengza 816 Mar 19 2019 hospital.csv.gz

\-rwxrwxrwx 1 chengza chengza 48940171 Mar 19 2019 infusionDrug.csv.gz

\-rwxrwxrwx 1 chengza chengza 229185768 Mar 19 2019 intakeOutput.csv.gz

\-rwxrwxrwx 1 chengza chengza 516807180 Mar 19 2019 lab.csv.gz

\-rwxrwxrwx 1 chengza chengza 134280520 Mar 19 2019 medication.csv.gz

\-rwxrwxrwx 1 chengza chengza 145541 Mar 19 2019 microLab.csv.gz

\-rwxrwxrwx 1 chengza chengza 23859454 Mar 19 2019 note.csv.gz

\-rwxrwxrwx 1 chengza chengza 197999490 Mar 19 2019 nurseAssessment.csv.gz

\-rwxrwxrwx 1 chengza chengza 97065382 Mar 19 2019 nurseCare.csv.gz

\-rwxrwxrwx 1 chengza chengza 1729907761 Mar 19 2019 nurseCharting.csv.gz

\-rwxrwxrwx 1 chengza chengza 13020953 Mar 19 2019 pastHistory.csv.gz

\-rwxrwxrwx 1 chengza chengza 10359850 Mar 19 2019 patient.csv.gz

\-rwxrwxrwx 1 chengza chengza 86238965 Mar 19 2019 physicalExam.csv.gz

\-rwxrwxrwx 1 chengza chengza 9006163 Mar 19 2019 respiratoryCare.csv.gz

\-rwxrwxrwx 1 chengza chengza 197776665 Mar 19 2019 respiratoryCharting.csv.gz

\-rwxrwxrwx 1 chengza chengza 42775816 Mar 19 2019 treatment.csv.gz

\-rwxrwxrwx 1 chengza chengza 239616310 Mar 19 2019 vitalAperiodic.csv.gz

\-rwxrwxrwx 1 chengza chengza 1784209686 Mar 19 2019 vitalPeriodic.csv.gz

根据之前安装MIMIC III数据集的经验，此处我不解压这些压缩文件。

下载代码仓库中的代码，主要用到的是build-db其中的posgres文件夹里的脚本。

\-rwxrwxrwx 1 chengza chengza 15618 Nov 10 15:04 Makefile

\-rwxrwxrwx 1 chengza chengza 8952 Nov 10 15:04 README-partition.md

\-rwxrwxrwx 1 chengza chengza 2533 Nov 10 15:04 README.md

\-rwxrwxrwx 1 chengza chengza 2144 Nov 10 15:04 create\_eicu\_user.sh

\-rwxrwxrwx 1 chengza chengza 11768 Nov 10 15:04 postgres\_add\_constraints.sql

\-rwxrwxrwx 1 chengza chengza 5857 Nov 10 15:04 postgres\_add\_indexes.sql

\-rwxrwxrwx 1 chengza chengza 5963 Nov 10 15:04 postgres\_checks.sql

\-rwxrwxrwx 1 chengza chengza 18638 Nov 10 15:04 postgres\_create\_tables.sql

\-rwxrwxrwx 1 chengza chengza 7384 Nov 10 15:04 postgres\_load\_data.sql

\-rwxrwxrwx 1 chengza chengza 8198 Nov 10 15:04 postgres\_load\_data\_7z.sql

\-rwxrwxrwx 1 chengza chengza 8066 Nov 10 15:04 postgres\_load\_data\_gz.sql

本以为接下来的操作都是根据README，结果发现里边的操作都是针对Linux的make操作，看来是要靠自己了。

我已经安装过MIMIC II，所以gZip和Postgres已经安装好的，配置好环境变量。参考先前的博客。

观察postgres\_load\_data\_gz.sql发现使用datadir标记了数据文件所在目录，稍后或许会用到。

首先在命令行窗口的postgres中创建数据库。

依次执行以下命令，其中的路径根据自己的实际情况修改。

CREATE DATABASE EICU OWNER postgres;

\\c eicu

create schema eicu;

set search\_path to eicu;

\\i 'F:/dev/data/eicu-collaborative-research-database-2.0/eicu-code-master/build-db/postgres/postgres\_create\_tables.sql';

\\set ON\_ERROR\_STOP 1

\\set datadir 'F:/dev/data/eicu-collaborative-research-database-2.0'

\\i 'F:/dev/data/eicu-collaborative-research-database-2.0/eicu-code-master/build-db/postgres/postgres\_load\_data\_gz.sql';

接下来因为导入数据库需要一段时间，所以会停顿比较久，不过比MIMIC III应该要小很多。MIMIC III最大的表解压后有40GB多，而eICU最大的两张表解压后也不过2到3GB而已。

导入之后是否要建立索引、添加约束、检查完整性就看自己心情了。

上次建立MIMIC III数据库放在了机械硬盘上，速度很慢，后来把Postgres的数据位置改到了SSD、上，迁移了数据。现在的计算机追求性能的时候还是要SSD才靠谱呀，机械硬盘也就用于单纯的存取不太需要持续访问的文件比较合适。
