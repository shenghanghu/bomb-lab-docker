export type ManualToolId = "linux" | "gdb" | "objdump" | "strings";

export interface ManualStep {
  title: string;
  description: string;
}

export interface ManualTool {
  id: ManualToolId;
  name: string;
  role: string;
  bestFor: string;
}

export interface ManualCommand {
  command: string;
  description: string;
}

export interface ManualCommandCategory {
  title: string;
  purpose: string;
  commands: readonly ManualCommand[];
}

export interface ManualPhaseObjective {
  phase: number;
  focus: string;
  objective: string;
}

export interface ManualMistake {
  mistake: string;
  correction: string;
}

export interface LabManual {
  title: string;
  subtitle: string;
  purpose: string;
  safetyNote: string;
  originalWorkflow: readonly ManualStep[];
  tools: readonly ManualTool[];
  gdbWorkflow: readonly ManualStep[];
  commandCategories: readonly ManualCommandCategory[];
  phaseObjectives: readonly ManualPhaseObjective[];
  commonMistakes: readonly ManualMistake[];
  firstSessionChecklist: readonly string[];
}

export const labManual = {
  title: "Bomb Lab 学生手册",
  subtitle: "从机器代码中恢复程序意图，而不是猜输入",
  purpose:
    "Bomb Lab 训练你阅读 x86-64 汇编、跟踪控制流、观察运行时状态，并把证据整理成可验证的伪代码。真正的目标是建立一套可重复的逆向分析流程。",
  safetyNote:
    "每份 Bomb 都可能不同。本手册只讲方法，不提供阶段输入、常量、地址或解答；请始终以你拿到的二进制文件为准，并在运行前设置断点。",
  originalWorkflow: [
    {
      title: "准备独立副本",
      description: "在课程指定的 Linux 环境中解压个人 Bomb，先阅读随包说明，再确认文件权限与运行方式。",
    },
    {
      title: "先做静态侦察",
      description: "用文件信息、反汇编和可见字符串了解二进制结构，建立函数与阶段清单，但不把零散文本当成答案。",
    },
    {
      title: "逐阶段调试",
      description: "阶段按顺序读取输入。一次只研究当前阶段，在关键函数与失败路径前设置断点。",
    },
    {
      title: "记录已验证输入",
      description: "把已经通过程序验证的行保存在自己的输入文件和分析笔记中，重启时复用，避免重复劳动。",
    },
    {
      title: "遵守课程提交规则",
      description: "原版课程部署可能记录拆弹或爆炸事件。是否联网、如何计分以及怎样提交，应以本课程 handout 为准。",
    },
  ],
  tools: [
    {
      id: "linux",
      name: "Linux Container",
      role: "由 Docker Runtime 提供与 Bomb 兼容的 Linux 用户空间，让可执行文件和调试工具在预期环境中运行。",
      bestFor: "进入容器内的实验目录、管理文件、保存输入与启动其他工具。",
    },
    {
      id: "gdb",
      name: "GDB",
      role: "动态观察程序：设置断点、单步执行、查看寄存器、内存、调用栈与分支结果。",
      bestFor: "验证你对反汇编的解释，并定位推理中不确定的地方。",
    },
    {
      id: "objdump",
      name: "objdump",
      role: "在不运行 Bomb 的情况下生成反汇编，适合搜索函数、调用关系与整体控制流。",
      bestFor: "制作可标注的静态底稿，和 GDB 中的动态观察互相印证。",
    },
    {
      id: "strings",
      name: "strings",
      role: "快速列出二进制中的可打印文本，帮助发现提示、格式串、函数用途和成功或失败消息。",
      bestFor: "早期侦察；它是线索索引，不是答案生成器。",
    },
  ],
  gdbWorkflow: [
    {
      title: "启动并统一阅读格式",
      description: "从 Bomb 所在目录启动 GDB，选择自己熟悉的反汇编语法，并确认目标文件已正确加载。",
    },
    {
      title: "先设断点再运行",
      description: "在当前阶段入口和失败函数上断下，避免用反复试错代替分析。",
    },
    {
      title: "先看整段，再走局部",
      description: "完整反汇编当前函数，标出调用、比较、条件跳转、循环回边和返回路径。",
    },
    {
      title: "围绕问题单步",
      description: "只有在需要确认数据来源或分支条件时才单步，并在指令前后检查相关寄存器和内存。",
    },
    {
      title: "翻译成伪代码",
      description: "把寄存器角色、局部变量、循环条件和数据关系写成简洁伪代码，不要逐行机械抄写汇编。",
    },
    {
      title: "用一次实验验证假设",
      description: "根据证据构造候选输入，观察它经过的路径；若不符合预期，回到假设而不是继续盲猜。",
    },
  ],
  commandCategories: [
    {
      title: "启动与显示",
      purpose: "加载目标并建立一致的阅读环境。",
      commands: [
        { command: "gdb ./bomb", description: "从当前目录加载 Bomb。" },
        { command: "set disassembly-flavor intel", description: "切换为 Intel 语法；若课程使用 AT&T 语法，可保持默认。" },
        { command: "set pagination off", description: "避免长输出在分页提示处打断。" },
      ],
    },
    {
      title: "断点与运行控制",
      purpose: "先控制程序停在哪里，再开始观察。尖括号内容需要替换成你当前看到的符号。",
      commands: [
        { command: "break <current-phase-symbol>", description: "在当前阶段函数入口暂停。" },
        { command: "break explode_bomb", description: "在失败路径真正继续执行前停下。" },
        { command: "run", description: "从头启动当前调试会话。" },
        { command: "continue", description: "运行到下一个断点或程序结束。" },
      ],
    },
    {
      title: "反汇编与导航",
      purpose: "先理解函数全貌，再决定需要放大的局部。",
      commands: [
        { command: "disassemble <function-symbol>", description: "查看指定函数的完整反汇编。" },
        { command: "info functions", description: "浏览当前二进制中 GDB 能识别的函数符号。" },
        { command: "backtrace", description: "查看当前调用栈，确认程序如何到达这里。" },
      ],
    },
    {
      title: "单步与状态检查",
      purpose: "围绕当前假设观察最少但足够的运行时证据。",
      commands: [
        { command: "nexti", description: "执行一条机器指令，函数调用作为一步完成。" },
        { command: "stepi", description: "执行一条机器指令，并可进入被调用函数。" },
        { command: "info registers", description: "查看当前通用寄存器状态。" },
        { command: "x/<format> <expression>", description: "按所需格式检查内存；先确认宽度和数据类型。" },
      ],
    },
    {
      title: "静态侦察",
      purpose: "不运行目标，先生成可搜索、可标注的线索。",
      commands: [
        { command: "objdump -d ./bomb | less", description: "分页阅读整份反汇编。" },
        { command: "strings ./bomb | less", description: "分页浏览可打印字符串。" },
      ],
    },
  ],
  phaseObjectives: [
    {
      phase: 1,
      focus: "字符串与基本控制流",
      objective: "识别输入如何被传入比较函数，并学会从调用约定和返回值判断成功路径。",
    },
    {
      phase: 2,
      focus: "循环与数值关系",
      objective: "追踪数组元素、循环索引和相邻数据之间的约束，把循环翻译成简洁规则。",
    },
    {
      phase: 3,
      focus: "多路分支",
      objective: "理解条件链或跳转表如何选择路径，并整理同一输入中多个字段之间的联合约束。",
    },
    {
      phase: 4,
      focus: "函数调用与递归",
      objective: "跟踪参数、返回值和调用栈，理解辅助函数如何把输入映射成一个可验证的结果。",
    },
    {
      phase: 5,
      focus: "位运算与表驱动转换",
      objective: "观察输入如何经过掩码、索引或查表转换，并区分原始数据与变换后的数据。",
    },
    {
      phase: 6,
      focus: "指针与数据结构",
      objective: "识别节点、链接关系和重排过程，用内存观察验证数据结构必须满足的整体顺序。",
    },
  ],
  commonMistakes: [
    {
      mistake: "把运行 Bomb 当成猜谜游戏",
      correction: "先设置断点、写出约束，再用一次运行验证；连续试输入通常只会增加噪声。",
    },
    {
      mistake: "把 strings 的输出直接当答案",
      correction: "字符串只能说明二进制里存在某段文本，仍需结合引用位置和控制流判断用途。",
    },
    {
      mistake: "混淆 Intel 与 AT&T 操作数顺序",
      correction: "固定一种语法，并在笔记开头写清源操作数、目的操作数和内存寻址规则。",
    },
    {
      mistake: "忽略数据宽度、符号和进制",
      correction: "每次比较都确认寄存器宽度、符号扩展以及当前显示是十进制还是十六进制。",
    },
    {
      mistake: "照搬别人的 Bomb 结论",
      correction: "不同实例的常量和路径可能变化，只复用分析方法，不复用输入或地址。",
    },
    {
      mistake: "在库函数内部迷路",
      correction: "除非库函数行为正是问题核心，否则优先 nexti 或在返回后继续检查自己的阶段函数。",
    },
    {
      mistake: "没有保存证据链",
      correction: "记录函数草图、关键比较、已验证输入和仍待确认的问题，确保每个结论都能复现。",
    },
  ],
  firstSessionChecklist: [
    "在 Linux 容器中进入 Bomb 目录，并确认当前工作路径无误。",
    "阅读 README 或课程 handout，确认本课程的运行与计分规则。",
    "确认 Bomb 可执行，且 GDB、objdump、strings 可以调用。",
    "建立一个分析笔记和一个仅保存已验证输入的文本文件。",
    "启动 GDB，统一反汇编语法，并在当前阶段与失败函数前设置断点。",
    "只为第一阶段画出调用、比较、分支和返回路径，然后再考虑输入。",
  ],
} satisfies LabManual;
