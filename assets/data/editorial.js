window.XALZEROPH_DATA = Object.freeze({
  version: 1,
  profile: {
    name: "Zihan Xu",
    alias: "Xalzeroph",
    github: "https://github.com/Xalzeroph",
    orcid: "https://orcid.org/0009-0000-1782-2981",
    links: [
      {
        slug: "github",
        label: { en: "GitHub", zh: "GitHub" },
        url: "https://github.com/Xalzeroph",
        rel: "me",
        primary: true,
        about: true
      },
      {
        slug: "orcid",
        label: { en: "ORCID", zh: "ORCID" },
        url: "https://orcid.org/0009-0000-1782-2981",
        rel: "me",
        primary: true,
        about: true
      }
    ],
    signature: {
      en: "Questions become models. Models become code. Reality tests both.",
      zh: "问题成为模型。模型成为代码。现实检验二者。"
    },
    focus: {
      en: "Open-source systems research, mathematical modeling, and reliable engineering.",
      zh: "开源系统研究、数学建模与可靠工程。"
    },
    nameLine: {
      en: "From the unknown, through zero, toward infinity.",
      zh: "从未知出发，穿过零，走向无限。"
    }
  },
  researchAxes: [
    {
      slug: "systems",
      code: "A / 01",
      label: { en: "Systems", zh: "系统" },
      title: { en: "Open-source systems research", zh: "开源系统研究" },
      summary: {
        en: "Architectures and infrastructure that make complex systems explicit, inspectable, and reusable.",
        zh: "研究复杂系统的架构与基础设施，让结构显式、可检查、可复用。"
      },
      question: {
        en: "How should a system be structured so new ideas remain easy to test?",
        zh: "系统应如何组织，才能让新想法持续保持易于验证？"
      }
    },
    {
      slug: "modeling",
      code: "B / 02",
      label: { en: "Modeling", zh: "建模" },
      title: { en: "Mathematical modeling", zh: "数学建模" },
      summary: {
        en: "Turning real processes into explicit assumptions, variables, constraints, and measurable dynamics.",
        zh: "把真实过程转化为显式假设、变量、约束与可测量的动态。"
      },
      question: {
        en: "What is the smallest model that still preserves the structure that matters?",
        zh: "什么是仍能保留关键结构的最小模型？"
      }
    },
    {
      slug: "intelligence",
      code: "C / 03",
      label: { en: "Intelligence", zh: "智能" },
      title: { en: "Intelligent systems", zh: "智能系统" },
      summary: {
        en: "Agents, memory, multimodality, embodiment, and adaptive behavior across changing environments.",
        zh: "涵盖智能体、记忆、多模态、具身与变化环境中的自适应行为。"
      },
      question: {
        en: "How can intelligent behavior remain adaptive without becoming opaque?",
        zh: "智能行为如何保持自适应，同时不变得不可解释？"
      }
    },
    {
      slug: "engineering",
      code: "D / 04",
      label: { en: "Engineering", zh: "工程" },
      title: { en: "Reliable engineering", zh: "可靠工程" },
      summary: {
        en: "Reproducibility, testing, observability, recovery, and operational discipline around real systems.",
        zh: "关注可复现性、测试、可观测性、恢复与真实系统的运行纪律。"
      },
      question: {
        en: "How do we make ambitious systems remain trustworthy under real constraints?",
        zh: "高强度系统如何在真实约束下仍然保持可信？"
      }
    }
  ],
  researchDomains: [
    {
      slug: "agents",
      axes: ["systems", "intelligence", "engineering"],
      title: { en: "Agent Systems", zh: "智能体系统" },
      short: { en: "Agent", zh: "智能体" },
      keywords: { en: "agency · tools · multi-agent", zh: "自主性 · 工具 · 多智能体" }
    },
    {
      slug: "quant",
      axes: ["modeling", "systems", "engineering"],
      title: { en: "Quantitative Systems", zh: "量化系统" },
      short: { en: "Quant", zh: "量化" },
      keywords: { en: "markets · stochastic systems · risk", zh: "市场 · 随机系统 · 风险" }
    },
    {
      slug: "embodied",
      axes: ["intelligence", "systems"],
      title: { en: "Embodied Intelligence", zh: "具身智能" },
      short: { en: "Embodied", zh: "具身" },
      keywords: { en: "perception · action · world", zh: "感知 · 行动 · 世界" }
    },
    {
      slug: "multimodal",
      axes: ["intelligence", "modeling"],
      title: { en: "Multimodal Intelligence", zh: "多模态智能" },
      short: { en: "Multimodal", zh: "多模态" },
      keywords: { en: "vision · language · interaction", zh: "视觉 · 语言 · 交互" }
    },
    {
      slug: "memory",
      axes: ["intelligence", "systems"],
      title: { en: "Memory & Self-Evolution", zh: "记忆与自进化" },
      short: { en: "Memory", zh: "记忆" },
      keywords: { en: "experience · adaptation · learning", zh: "经验 · 适应 · 学习" }
    },
    {
      slug: "science",
      axes: ["systems", "modeling", "engineering"],
      title: { en: "Scientific Infrastructure", zh: "科研基础设施" },
      short: { en: "Science", zh: "科研" },
      keywords: { en: "experiments · evidence · reproducibility", zh: "实验 · 证据 · 可复现性" }
    }
  ],
  projectCategories: {
    research: { en: "Research", zh: "研究" },
    systems: { en: "Systems", zh: "系统" },
    quant: { en: "Quant", zh: "量化" }
  },
  projects: [
    {
      slug: "noetrium",
      title: "Noetrium",
      url: "https://github.com/Xalzeroph/Noetrium",
      category: "research",
      domains: ["agents", "memory", "science"],
      featured: true,
      code: "NOE",
      state: { en: "Open source", zh: "开源" },
      label: { en: "Research OS", zh: "科研操作系统" },
      description: {
        en: "A research OS for programmable agent experiments with durable identity, replay, recovery, and evidence.",
        zh: "面向可编程智能体实验的科研操作系统，提供持久身份、回放、恢复与证据能力。"
      },
      tags: {
        en: ["AI agents", "Research systems", "Reproducibility"],
        zh: ["AI 智能体", "科研系统", "可复现性"]
      }
    },
    {
      slug: "anchorbell",
      title: "AnchorBell",
      url: "https://github.com/Xalzeroph/AnchorBell",
      category: "quant",
      domains: ["quant"],
      featured: true,
      code: "ANB",
      state: { en: "Engineering", zh: "工程系统" },
      label: { en: "Quant systems", zh: "量化系统" },
      description: {
        en: "A Rust-first quantitative engine for deterministic replay, execution, market microstructure, and adaptive risk.",
        zh: "Rust 优先的量化引擎，面向确定性回放、执行、市场微观结构与自适应风险。"
      },
      tags: {
        en: ["Rust", "Replay", "Execution & risk"],
        zh: ["Rust", "回放", "执行与风险"]
      }
    },
    {
      slug: "charterion",
      title: "Charterion",
      url: "https://github.com/Xalzeroph/Charterion",
      category: "systems",
      domains: ["agents"],
      featured: true,
      code: "CHA",
      state: { en: "Open source", zh: "开源" },
      label: { en: "Agent control plane", zh: "智能体控制平面" },
      description: {
        en: "A local-first control plane for durable, role-based multi-agent engineering with isolated work and review.",
        zh: "本地优先的多智能体工程控制平面，提供持久角色、隔离工作与独立审查。"
      },
      tags: {
        en: ["Multi-agent", "Engineering control", "Local-first"],
        zh: ["多智能体", "工程控制", "本地优先"]
      }
    }
  ],

  // These collections intentionally start empty. The archive hides empty
  // sections automatically, so future achievements can be added without
  // redesigning the homepage or publishing placeholder content.
  experience: [],
  publications: [],
  writing: [],
  talks: []
});
