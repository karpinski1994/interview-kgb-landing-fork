export interface FAQ {
  id: string;
  question: string;
  answer: string;
}

export const FAQS: FAQ[] = [
  {
    id: "faq-identify-questions",
    question: "How does Interview KGB identify relevant interview questions?",
    answer:
      "It combines candidate-reported interview experiences, public engineering signals and the requirements of your target role to identify relevant topics and formulate targeted questions.",
  },
  {
    id: "faq-ranking",
    question: "How does Interview KGB rank questions and topics?",
    answer:
      "Machine-learning analysis scores topics based on how strongly they align with available company, engineering, role, and candidate-reported signals. Rankings reflect research alignment—not a guaranteed probability that a specific question will be asked.",
  },
  {
    id: "faq-real-experiences",
    question: "Does it use real interview experiences—and only public sources?",
    answer:
      "Yes. Interview KGB analyzes publicly available candidate reports, engineering signals, and role requirements where relevant information exists. It never accesses private accounts or confidential data, and clearly distinguishes documented experiences from research-based inferences.",
  },
  {
    id: "faq-guarantee",
    question: "Does Interview KGB guarantee that I'll pass?",
    answer:
      "No. It helps you understand the company and prepare with more relevant information. Interview performance and hiring decisions remain outside its control.",
  },
  {
    id: "faq-vs-chatgpt",
    question: "How is it different from ChatGPT?",
    answer:
      "Interview KGB combines a structured company research process, candidate experiences, engineering signals and job requirements into an organized intelligence report.",
  },
  {
    id: "faq-launch",
    question: "How does Wave 2 Early Access work—and how is it priced?",
    answer:
      "Wave 1 (all 50 free beta spots) filled in under 24 hours. Because every deep investigation runs live research agents and LLM analysis across 15 sources, Wave 2 uses fair pay-per-tokens usage pricing—you only pay for the tokens your investigations actually use, with no monthly subscriptions. You can also earn free credits by helping us improve Interview KGB—submit anonymized interview answers or recommend the system. Original Wave 1 founding testers keep their free beta access.",
  },
];
