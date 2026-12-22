type Example = {
  topic: string;
  setup: string;
  question: string;
  hint: string;
  answer: string;
};

// Match public content by title within a subject. Database IDs vary between
// installs and an edited lesson may no longer teach the same concept.
const examples: Record<string, Example> = {
  'intro-programming': {
    topic: 'The Unix Shell and Command Composition',
    setup: 'Imagine a list with one fruit per line. The command sort puts the lines in order. A pipe (|) passes that result to the next command. The command uniq removes adjacent duplicates.',
    question: 'If the lines are pear, apple, pear, what does sort | uniq print?',
    hint: 'Write down the three lines in alphabetical order first. Which two are now neighbours?',
    answer: 'It prints apple, then pear on the next line. Sorting put the two pears together, so uniq kept only one. Running uniq first would have kept both pears.',
  },
  'single-var-calculus': {
    topic: 'The Limit Concept and Limit Laws',
    setup: 'For f(x) = 2x + 1, an input of 2.9 gives 6.8. From the other side, 3.1 gives 7.2.',
    question: 'What number do the outputs approach as x gets closer to 3?',
    hint: 'Try 2.99 and 3.01. Look for a number between their outputs.',
    answer: 'The limit is 7. The outputs 6.98 and 7.02 approach 7 from opposite sides. Each time the input gap shrinks tenfold, the output gap does too.',
  },
  'discrete-math': {
    topic: 'Propositional Logic and Connectives',
    setup: 'A library lets you borrow a book if you have a card AND the book is available. Both facts must be true.',
    question: 'You have a card, but the book is on loan. Would changing AND to OR change the decision?',
    hint: 'For OR, count how many true facts are needed.',
    answer: 'Yes. AND gives false because one fact is false. OR gives true because your card alone satisfies one side. That would make a poor borrowing rule!',
  },
  'multivar-calculus': {
    topic: 'Vectors, Coordinates, and the Dot Product',
    setup: 'A dot product multiplies matching coordinates and adds the results. For (1, 2) and (3, 4), it gives 1 × 3 + 2 × 4 = 11.',
    question: 'What is the dot product of (2, 1) and (1, −2)?',
    hint: 'The second multiplication has a negative result.',
    answer: '2 × 1 + 1 × (−2) = 0. For these two nonzero vectors, a zero dot product means their directions form a right angle.',
  },
  'linear-algebra': {
    topic: 'Vectors and Linear Combinations',
    setup: 'A move A takes you two squares right. A move B takes you one square up. A + B therefore takes you to (2, 1) from the origin.',
    question: 'Where does 2A + 3B take you from the origin?',
    hint: 'Count horizontal and vertical steps separately.',
    answer: 'You arrive at (4, 3). Two copies of A give four squares right. Three copies of B give three squares up. Combining scaled moves is a linear combination.',
  },
  'probability-statistics': {
    topic: 'Sample Spaces, Events, and the Axioms of Probability',
    setup: 'A fair die has six equally likely outcomes. Rolling an even number means landing on 2, 4 or 6, so its probability is 3/6.',
    question: 'What is the probability of rolling a number greater than 4?',
    hint: 'Does 4 itself count?',
    answer: 'Only 5 and 6 qualify. That gives 2 of the 6 possible outcomes, or 1/3. Counting outcomes works here because the die is fair.',
  },
  dsa: {
    topic: 'Asymptotic Notation and Growth Rates',
    setup: 'Imagine checking every name in a list exactly once. A list of 10 names takes 10 checks.',
    question: 'If the list doubles twice, how many checks will you make?',
    hint: 'Double the list length once, then double it again.',
    answer: 'You make 40 checks. The list grew from 10 to 20 to 40. One check per name makes the work grow linearly with the list length.',
  },
  'computer-systems': {
    topic: 'Boolean Algebra and Logic Gates',
    setup: 'An AND gate outputs 1 only when both inputs are 1. A NOT gate flips a single bit.',
    question: 'Feed 1 and 0 into AND, then send its result into NOT. What comes out?',
    hint: 'Find the output of the first gate before you flip it.',
    answer: 'AND outputs 0 because one input is 0. NOT flips that to 1. The two gates together act as a NAND gate.',
  },
  'operating-systems': {
    topic: 'What an OS Is: Virtualization, Concurrency, Persistence',
    setup: 'Your laptop plays music while you type. Imagine that it has just one CPU core and can run only one task at a time.',
    question: 'How can both programs keep making progress?',
    hint: 'Imagine giving each program a short turn.',
    answer: 'The operating system switches between tasks. It saves where each task paused and restores that state on its next turn. Rapid turns let you hear music while typing.',
  },
  'computer-networking': {
    topic: 'The Internet, Protocols & the Nuts-and-Bolts View',
    setup: 'A message is split into three numbered packets. Packet 1 arrives first. Packet 3 gets there before packet 2.',
    question: 'Which packet should a receiver that delivers data in order wait for?',
    hint: 'Compare arrival order with the original order.',
    answer: 'It waits for packet 2 and can hold packet 3 meanwhile. Sequence numbers tell the receiver how to put the pieces back together.',
  },
  databases: {
    topic: 'The Relational Model',
    setup: 'A table lists books with columns for ID and title. Two different books can have the same title. Every ID is unique and present.',
    question: 'Which column could you use as a primary key?',
    hint: 'A key should identify exactly one row.',
    answer: 'Use ID. Looking up a repeated title might return two rows. A unique, nonempty ID lets you select one book even if its title changes.',
  },
  'theory-of-computation': {
    topic: 'Alphabets, Strings, and Languages',
    setup: 'Imagine an alphabet containing only a and b. A language contains every string over this alphabet that ends in b. For example, ab belongs.',
    question: 'Which of ba, abb and cb belongs?',
    hint: 'Check both the allowed letters and the final letter.',
    answer: 'Only abb belongs. The string ba ends in a. The string cb ends in b but uses a letter outside the alphabet.',
  },
  'software-engineering': {
    topic: "Git's Mental Model: Snapshots, the DAG, and the Three Areas",
    setup: 'You edit a file, stage it in Git, then edit it again. The staged copy still contains the first edit.',
    question: 'Which edits will a plain git commit save?',
    hint: 'Think of the staging area as the draft of the next snapshot.',
    answer: 'The commit includes just the first edit. The second edit remains in the working directory until you stage it.',
  },
  compilers: {
    topic: 'The Compilation Pipeline',
    setup: 'A compiler first groups characters into tokens. In 2 + 3 the tokens are a number, a plus sign and another number.',
    question: 'How many tokens are in 12 + 34?',
    hint: 'Adjacent digits can belong to one number.',
    answer: 'There are three tokens. The lexer reads 12 as a single number, then +, then 34 as a single number. A parser can then use these tokens to build an expression.',
  },
  'distributed-systems': {
    topic: 'System models and the fallacies of distributed computing',
    setup: 'An app sends a request to save a document. After five seconds there is still no reply.',
    question: 'Can the app conclude that the document was never saved?',
    hint: 'Imagine the reply taking a different journey from the request.',
    answer: 'No. The server might have saved the document and its reply could be delayed or lost. A timeout tells the app how long it waited, while the outcome is still uncertain.',
  },
  'classical-ai': {
    topic: 'Rational Agents & the Agent-Environment Framework',
    setup: 'A vacuum robot senses dirt under its brush. Cleaning earns 3 points and costs 1 point of energy. Waiting earns and costs nothing.',
    question: 'Which action maximizes the immediate score?',
    hint: 'Subtract energy cost from the reward for each action.',
    answer: 'Cleaning gives 3 − 1 = 2 points. Waiting gives 0. Cleaning wins under this scoring rule. If energy cost rose above 3 points, the choice would change.',
  },
  'machine-learning': {
    topic: 'The Supervised Learning Setup and Empirical Risk Minimization',
    setup: 'A model predicts a journey will take 12 minutes. It takes 15. The absolute error is the distance between those values, or 3 minutes.',
    question: 'A second prediction is 18 minutes for a 17-minute trip. What is the average absolute error across the two trips?',
    hint: 'Count the second error as a positive distance too.',
    answer: 'The second error is 1 minute. The average is (3 + 1) / 2 = 2 minutes. This measures performance on these two examples.',
  },
  'deep-learning': {
    topic: 'The Multilayer Perceptron and Feedforward Computation',
    setup: 'A small neuron doubles its input, subtracts 3 and replaces any negative result with zero. An input of 4 gives 8 − 3 = 5.',
    question: 'What output do you get for an input of 1?',
    hint: 'Apply the last rule after subtracting 3.',
    answer: 'Doubling 1 gives 2. Subtracting 3 gives −1, which becomes 0. This final step is a common activation function called ReLU.',
  },
  nlp: {
    topic: 'The Distributional Hypothesis and Word Meaning',
    setup: 'You read “the wug barked” and “I walked my wug on a leash”. The word wug is new to you.',
    question: 'Which word fits these surroundings better, dog or notebook?',
    hint: 'Substitute each word in both sentences.',
    answer: 'Dog fits both contexts. Surrounding words can give clues about meaning. Two examples suggest a meaning, but more contexts would make the guess stronger.',
  },
  'computer-vision': {
    topic: 'Image Formation and Camera Models',
    setup: 'In a pinhole camera, doubling the distance to an upright object halves its image height. A sign fills 80 pixels at 2 metres.',
    question: 'How tall will the same sign appear at 8 metres with the same camera?',
    hint: 'Count the doublings from 2 to 8 metres.',
    answer: 'The sign appears 20 pixels tall. At 4 metres it takes 40 pixels. At 8 metres that halves again to 20.',
  },
  'reinforcement-learning': {
    topic: 'The Markov Decision Process (MDP) Formalism',
    setup: 'One path earns 2 points now and ends. A second path earns 0 now and 5 on the next step, then ends. Future points count at half value per step.',
    question: 'Which path gives a larger discounted return?',
    hint: 'Multiply the reward one step ahead by 0.5.',
    answer: 'The second path gives 0 + 0.5 × 5 = 2.5 points, which beats 2. A future reward can justify taking a smaller reward now.',
  },
  'robot-kinematics': {
    topic: 'Configuration and Degrees of Freedom',
    setup: 'A robot arm has two hinges. Each hinge turns independently, and one angle describes each hinge.',
    question: 'If the first hinge is locked at a fixed angle, how many independent angles are left to choose?',
    hint: 'Count only the choices you can still change.',
    answer: 'One. The free hinge can still turn, while the first angle is fixed. The arm now has one degree of freedom.',
  },
  'robot-dynamics': {
    topic: 'Why Dynamics: Forces, Motion, and the Two Central Problems',
    setup: 'On a frictionless floor, a net force of 6 newtons accelerates a 2 kg cart at 3 m/s². Acceleration equals net force divided by mass.',
    question: 'What acceleration does the same force give a 3 kg cart?',
    hint: 'Keep 6 in the numerator and change the mass.',
    answer: '6 / 3 = 2 m/s². More mass gives a smaller acceleration when the net force stays the same.',
  },
  'control-theory': {
    topic: 'The Feedback Loop and Closed-Loop Transfer Functions',
    setup: 'A thermostat computes error as target temperature minus measured temperature. A target of 22 °C and a reading of 19 °C give an error of +3 °C.',
    question: 'What happens to the error as the room warms to 23 °C?',
    hint: 'Keep the target at 22 and subtract the new reading.',
    answer: 'The error becomes 22 − 23 = −1 °C. The changed sign tells the controller the room is now above its target.',
  },
  'motion-planning': {
    topic: 'Configuration Space (C-space)',
    setup: 'A round robot has a radius of 20 cm. Beside a straight wall, its centre must stay more than 20 cm away to avoid touching the wall.',
    question: 'Can its centre follow a path 15 cm from the wall?',
    hint: 'Compare the centre’s clearance with the robot’s radius.',
    answer: 'No. The body would overlap the wall by 5 cm. Marking the strip near the wall as blocked lets us plan a path just for the centre.',
  },
  'robot-perception': {
    topic: 'The Pinhole Camera Model',
    setup: 'A camera sees a marker 60 pixels tall at 1 metre. In a pinhole model, image height varies inversely with distance.',
    question: 'The same marker now appears 30 pixels tall and still faces the camera. How far away is it?',
    hint: 'The image height has halved.',
    answer: 'The marker is 2 metres away. To keep height times distance constant, halving the image height doubles the distance.',
  },
  slam: {
    topic: 'State, Belief, and the Markov Assumption',
    setup: 'A robot might be in either of two rooms. Its current belief assigns a 70% chance to room A and a 30% chance to room B.',
    question: 'Does choosing room A as the best guess mean room B is impossible?',
    hint: 'Look for probability left on the other room.',
    answer: 'No. The best guess is A, but B still has a 30% chance. Keeping the full belief lets a later observation change the robot’s estimate.',
  },
  ros: {
    topic: 'Nodes, the Computation Graph, and Client Libraries',
    setup: 'A ROS camera node publishes images on one topic. A display node subscribes to that topic to receive the images.',
    question: 'How can a second node also receive images to count objects?',
    hint: 'A topic can have more than one subscriber.',
    answer: 'The counting node subscribes to the same image topic with a compatible message type and settings. The camera can publish once for both subscribers.',
  },
  'learning-robotics': {
    topic: 'The Robot Learning Problem: MDPs and POMDPs',
    setup: 'A robot faces a closed box. Its camera shows the outside, while the hidden contents determine the box’s weight.',
    question: 'Can a single image always tell the robot how much the box weighs?',
    hint: 'Imagine two identical boxes, one empty and one full.',
    answer: 'No. The same observation can come from different underlying states. A weight sensor could provide information missing from the image. This is partial observability.',
  },
};

export function openingExample(subjectSlug?: string, topicTitle?: string) {
  if (!subjectSlug || !topicTitle) return;
  const example = examples[subjectSlug];
  return example?.topic === topicTitle ? example : undefined;
}
