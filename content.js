window.CONTENT = {
  nav: [
    "2026 in Review",
    "2027 Possible Futures",
    "Behind the Simulation"
  ],
  review: {
    label: "Share of 237 news stories, sorted by Edge0-145B, percentages worked out from the counts.",
    said: {
      over: "In one sentence, from the run in the film",
      text: "If 2024 was the year AI learned to think before answering, and 2025 was the year it was called an agent, 2026 was the year it moved in — and the neighborhood started filing complaints."
    },
    items: [
      {
        name: "Open models",
        pct: 8,
        basis: "20 of 237 stories",
        text: "Moonshot released Kimi K3, a large open model. Open models are ones anyone can download.",
        shape: "open"
      },
      {
        name: "AI agents",
        pct: 8,
        basis: "19 of 237 stories",
        text: "Meta says its Muse agent books travel and makes purchases. It started for users in the U.S. only. Agents do tasks, not just answer.",
        shape: "agents"
      },
      {
        name: "Embodied AI",
        pct: 7,
        basis: "16 of 237 stories",
        text: "Boston Dynamics tested Atlas for a week at Hyundai's plant; it needed human help about every 20 minutes and ran at about half of the speed that is needed.",
        shape: "embodied"
      },
      {
        name: "On-device AI",
        pct: 3,
        basis: "6 of 237 stories",
        text: "Apple began rolling out Siri AI as a beta, at first in English. The rollout reaches eligible phones and Macs.",
        shape: "device"
      },
      {
        name: "AI systems",
        pct: 21,
        basis: "49 of 237 stories",
        text: "OpenAI released GPT-6 Astra, a new model for complex work. This group holds new models and what they did, right or wrong.",
        shape: "own1"
      },
      {
        name: "AI business",
        pct: 27,
        basis: "64 of 237 stories",
        text: "Anthropic listed on Nasdaq, as investors backed AI companies. This group holds money, listings, chips, and jobs.",
        shape: "own2"
      },
      {
        name: "AI rules",
        pct: 27,
        basis: "63 of 237 stories",
        text: "The EU began enforcing AI Act transparency rules. Governments passed new rules, not only planned them.",
        shape: "own3"
      }
    ]
  },
  futures: {
    title: "2027 Possible Futures",
    note: "Same question, same news file, five more separate runs; the run in the film is not one of them. This is how Edge0-145B sees 2027.",
    same: "All five runs expect rules, power limits, and supervised robot pilots.",
    split: "Five separate runs, one and the same direction; the difference is only in detail.",
    nodes: [
      {
        id: "n0",
        label: "End of 2026",
        x: 0,
        y: 0.5,
        kind: "start",
        runs: [1, 2, 3, 4, 5],
        words: []
      },
      {
        id: "n1",
        label: "Rules take effect",
        x: 0.2,
        y: 0.25,
        kind: "same",
        runs: [1, 2, 3, 4, 5],
        words: [
          { run: 1, text: "A year of enforcement, not announcement." },
          { run: 2, text: "agent permissions, logging, kill switches, auditability, incident reporting" },
          { run: 3, text: "the year of supervised agents, audit regimes" },
          { run: 4, text: "Agent governance becomes mandatory rather than voluntary" },
          { run: 5, text: "the year of agent compliance, not agent novelty" }
        ]
      },
      {
        id: "n2",
        label: "Power and memory",
        x: 0.4,
        y: 0.65,
        kind: "same",
        runs: [1, 2, 3, 4, 5],
        words: [
          { run: 1, text: "Power and memory decide the winners." },
          { run: 2, text: "Expect 2027 to be an infrastructure year" },
          { run: 3, text: "Compute and power become the main business constraints" },
          { run: 4, text: "Compute and power remain the real moat" },
          { run: 5, text: "2027 will be dominated by energy and memory constraints" }
        ]
      },
      {
        id: "n3",
        label: "Jobs and layoffs",
        x: 0.6,
        y: 0.15,
        kind: "same",
        runs: [1, 2, 4, 5],
        words: [
          { run: 1, text: "Expect the legal fight over \"AI as cause\" to be a major 2027 story." },
          { run: 2, text: "Labor fights will focus on the right to not be fired “because of AI”" },
          { run: 4, text: "Labor conflict becomes organized and legal" },
          { run: 5, text: "2027 will be white-collar restructuring, not a single unemployment cliff" }
        ]
      },
      {
        id: "n4",
        label: "Valuations tested",
        x: 0.8,
        y: 0.85,
        kind: "same",
        runs: [1, 3, 5],
        words: [
          { run: 1, text: "the year the paper and the receipts first argue" },
          { run: 3, text: "more scrutiny of AI capex and circular deals" },
          { run: 5, text: "2027 will be a market-reality check year for AI valuations" }
        ]
      },
      {
        id: "n5",
        label: "Robots stay pilots",
        x: 1,
        y: 0.5,
        kind: "end",
        runs: [1, 2, 3, 4, 5],
        words: [
          { run: 1, text: "Robots: real pilots, still no revolution." },
          { run: 2, text: "Physical AI will be pilot-heavy, not replacement-heavy" },
          { run: 3, text: "Humanoid robots will enter narrow industrial pilots, not broad labor replacement" },
          { run: 4, text: "Robots move into supervised factories, not general replacement" },
          { run: 5, text: "2027 will have many humanoid/robot pilots, but few fully generalized robot workforces" }
        ]
      }
    ],
    paths: [
      {
        name: "Rules and receipts",
        text: "Run 1: rules bite, power limits scale, whether AI is the cause of job cuts is fought in court, valuations face revenue, robots stay narrow.",
        nodes: ["n0", "n1", "n2", "n3", "n4", "n5"]
      },
      {
        name: "Stress test year",
        text: "Run 2: rules turn real, power and memory bind, job rights are litigated, robots remain supervised pilots.",
        nodes: ["n0", "n1", "n2", "n3", "n5"]
      },
      {
        name: "Supervised checks",
        text: "Run 3: supervised agents, power as the limit, valuations tested against real revenue, robots in narrow pilots.",
        nodes: ["n0", "n1", "n2", "n4", "n5"]
      },
      {
        name: "Under constraint",
        text: "Run 4: agent governance turns mandatory, power and memory bind, labor fights grow legal, robots stay supervised.",
        nodes: ["n0", "n1", "n2", "n3", "n5"]
      },
      {
        name: "AI with seatbelts",
        text: "Run 5: compliance replaces novelty, power limits build, job changes are contested, valuations meet revenue, robots stay pilots.",
        nodes: ["n0", "n1", "n2", "n3", "n4", "n5"]
      }
    ]
  },
  behind: {
    title: "Behind the Simulation",
    measured: {
      head: "Running on Edge0's own computer",
      note: "This page was made from the run in the film and five more separate runs.",
      rows: [
        {
          over: "The run in the film",
          value: "3 min 2 s",
          label: "from the question to the end of the answer"
        },
        {
          value: "18,429",
          label: "tokens written, thinking included, with 104,808 read"
        },
        {
          over: "Five more separate runs, for the 2027 map",
          value: "120,156",
          label: "tokens written in all five, 1 min 51 s to 5 min 58 s each, with 345,405 read"
        }
      ]
    },
    official: {
      head: "Official figures from Edge0",
      note: "These come from an official test. The first row is the minimum a computer must have; the next two are measured use on a card with more room.",
      rows: [
        {
          over: "Minimum requirement",
          value: "16 GiB + 20 GiB",
          label: "at least 16 GiB of GPU memory and 20 GiB of system memory"
        },
        {
          over: "In use, measured on an RTX 5090 D (24 GB), Q3_K version",
          value: "23.14 GiB",
          label: "GPU memory in use"
        },
        {
          value: "31.28 GiB",
          label: "system memory in use"
        },
        {
          over: "The model",
          value: "145 billion",
          label: "parameters in total, about 10.12 billion active per token"
        }
      ]
    }
  }
};
