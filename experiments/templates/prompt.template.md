<!--
新提示词模板：复制到 experiments/prompts/<你的提示词id>.md 后，把本注释整段删掉，只留下真正发给模型的原文。
重要规则：
  1. 一个提示词文件只放模型收到的原始正文；不要混入模型回答、测试者的评价或运行参数（那些写进 run 的 record.json）。
  2. 已发布的提示词文件不要再改字。要改需求就新建文件并升 version / 换 id；这样旧 run 的 SHA-256 仍能复现。
  3. 在 record.json 里填 file/sha256/characters/lines/bytes；npm run bench:sync 会逐字节核对原文。
-->
