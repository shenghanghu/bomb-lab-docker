export interface PhaseGuide {
  phase: number;
  codename: string;
  focus: string;
  objective: string;
  commands: string[];
  hints: [string, string, string, string];
}

export const phaseGuides: PhaseGuide[] = [
  {
    phase: 1,
    codename: "ECHO LOCK",
    focus: "字符串与函数调用",
    objective: "认出参数如何传入比较函数，并用内存查看命令验证自己的判断。",
    commands: ["break phase_1", "disassemble phase_1", "x/s $rdi"],
    hints: [
      "先在 phase_1 入口停住。不要急着单步每条指令，先找这个函数调用了谁。",
      "观察 call 之前两个参数寄存器分别指向哪里；其中一个来自你的输入。",
      "本阶段的核心是一次字符串比较。比较函数的返回值决定炸弹是否跳向爆炸路径。",
      "伪代码结构：接收输入字符串 → 与程序内某个字符串比较 → 相等则返回，否则爆炸。",
    ],
  },
  {
    phase: 2,
    codename: "SEQUENCE BUS",
    focus: "循环与整数数组",
    objective: "从循环中的更新和比较关系，恢复六个整数之间的规律。",
    commands: ["break phase_2", "disassemble phase_2", "x/6dw $rsp"],
    hints: [
      "先确认输入函数读取了几个整数，再观察这些整数被放到了哪里。",
      "找到循环里的 cmp 指令，记录每轮被比较的两个数组元素，而不是只看最终跳转。",
      "循环中有一个简单的算术更新。把每次迭代写成表格，比盯着寄存器更清楚。",
      "伪代码结构：读取六个数 → 检查首项 → 对相邻项执行固定关系检查 → 全部满足才通过。",
    ],
  },
  {
    phase: 3,
    codename: "SWITCH GRID",
    focus: "条件分支与跳转表",
    objective: "理解编译器如何把 switch 语句变成间接跳转，并约束多个输入字段。",
    commands: ["break phase_3", "disassemble phase_3", "info registers"],
    hints: [
      "先看 sscanf 的格式串，确认这一关到底需要几个输入字段。",
      "注意范围检查之后的间接 jmp；索引不同会进入不同代码块。",
      "这是一张 switch 跳转表。选择一个合法分支，沿着它走到最终比较即可。",
      "伪代码结构：解析多个值 → 校验索引范围 → switch(index) 计算目标值 → 与输入比较。",
    ],
  },
  {
    phase: 4,
    codename: "RECURSION CORE",
    focus: "递归与返回值",
    objective: "跟踪递归函数的参数边界和返回值组合，而不是机械展开全部调用。",
    commands: ["break phase_4", "disassemble phase_4", "break func4"],
    hints: [
      "先在 phase_4 外层找输入范围，避免一开始就掉进递归细节。",
      "进入辅助函数后，记录每次递归调用时参数是怎样缩小的。",
      "这个函数具有二分搜索式结构；返回值编码了递归路径。画调用树会很有效。",
      "伪代码结构：检查输入范围 → 递归搜索目标 → 验证递归返回值和另一输入字段。",
    ],
  },
  {
    phase: 5,
    codename: "NIBBLE MATRIX",
    focus: "位运算与查表",
    objective: "识别字符经过掩码和索引转换后，如何映射为新的字符串。",
    commands: ["break phase_5", "disassemble phase_5", "x/16cb $rax"],
    hints: [
      "先确认程序要求的输入长度。长度不满足时，后面的分析都没有意义。",
      "观察循环里每个字符经过了什么位运算，以及结果被用作哪个数组的下标。",
      "常见结构是取字符的低若干位查表。多个原字符可能得到同一个索引。",
      "伪代码结构：检查长度 → 对每个字符做掩码 → 查表生成新串 → 比较目标字符串。",
    ],
  },
  {
    phase: 6,
    codename: "LINKED ARRAY",
    focus: "链表、指针与重排",
    objective: "把寄存器和内存中的节点关系画成链表，再推导输入对应的重排顺序。",
    commands: ["break phase_6", "disassemble phase_6", "x/3gx $rax"],
    hints: [
      "先把所有输入约束列出来：数量、范围以及是否允许重复。",
      "程序会把输入转换成节点选择。用 x/3gx 逐个记录节点值和 next 指针。",
      "不要在脑内追链表。画出节点编号、节点值、next 三列表，再观察重新链接后的排序检查。",
      "伪代码结构：验证六个索引 → 映射到六个节点 → 按输入重连 → 检查节点值的顺序。",
    ],
  },
];

export function getPhaseGuide(phase: number): PhaseGuide {
  return phaseGuides[Math.max(0, Math.min(phase - 1, phaseGuides.length - 1))];
}
