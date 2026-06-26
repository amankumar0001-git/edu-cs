import { Semester } from '../types';

export const roadmapData: Semester[] = [
  {
    id: 1,
    title: 'Freshman Fall (Semester 1)',
    overview: 'Establish the core mathematical, physical, and foundational programming skills required for the MIT Course 6-3 curriculum.',
    keyFocus: 'Calculus, Classical Mechanics, Python Basics',
    outcomes: [
      'Master single-variable calculus.',
      'Understand Newtonian mechanics.',
      'Write basic Python programs to solve algorithmic problems.',
    ],
    subjects: [
      {
        id: '18-01',
        code: '18.01',
        name: 'Single Variable Calculus',
        difficulty: 3,
        description: 'Differentiation and integration of functions of one variable, with applications.',
        priority: 'core',
        concepts: ['Limits', 'Derivatives', 'Integrals', 'Taylor Series'],
        prerequisites: [],
        outcomes: ['Calculate limits and derivatives', 'Apply integration to physical problems'],
        practiceFocus: ['Solving intensive psets', 'Applying calculus to physics'],
        pitfalls: ['Memorizing formulas instead of understanding derivations'],
        aiWorldConnection: ['Foundational math required for backpropagation in neural networks.'],
        projectIdeas: ['Write a program to numerically integrate a function.'],
        chapters: [
          {
            name: 'Derivatives',
            summary: 'Rates of change and limits.',
            topics: [
              { name: 'Limits and Continuity', importance: 'high', subtopics: ['Epsilon-delta definition', 'LHopitals Rule'] },
              { name: 'Differentiation Rules', importance: 'high', subtopics: ['Chain rule', 'Product rule', 'Quotient rule'] }
            ]
          },
          {
            name: 'Integration',
            summary: 'Definite and indefinite integrals.',
            topics: [
              { name: 'Fundamental Theorem of Calculus', importance: 'high', subtopics: ['Part 1 and 2'] },
              { name: 'Techniques of Integration', importance: 'medium', subtopics: ['Substitution', 'Integration by parts'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 18.01', url: 'https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/', type: 'course' }]
      },
      {
        id: '6-100a',
        code: '6.100A',
        name: 'Introduction to Computer Science Programming in Python',
        difficulty: 2,
        description: 'Introduction to computer science and programming for students with little or no programming experience.',
        priority: 'core',
        concepts: ['Variables', 'Loops', 'Functions', 'Recursion', 'Basic Data Structures'],
        prerequisites: [],
        outcomes: ['Write small scripts in Python', 'Understand algorithmic thinking'],
        practiceFocus: ['Coding assignments in Python', 'Debugging small programs'],
        pitfalls: ['Ignoring variable scope', 'Infinite loops in recursion'],
        aiWorldConnection: ['Python is the lingua franca of AI.'],
        projectIdeas: ['Hangman game simulator', 'Wordle solver'],
        chapters: [
          {
            name: 'Python Basics',
            topics: [
              { name: 'Control Flow', importance: 'high', subtopics: ['If statements', 'For/While loops'] },
              { name: 'Functions & Scope', importance: 'high', subtopics: ['Defining functions', 'Local vs Global'] }
            ]
          },
          {
            name: 'Data Structures',
            topics: [
              { name: 'Lists and Dictionaries', importance: 'high', subtopics: ['List comprehensions', 'Hashing concepts'] },
              { name: 'Recursion', importance: 'high', subtopics: ['Base cases', 'Recursive steps'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.0001', url: 'https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/', type: 'course' }]
      }
    ]
  },
  {
    id: 2,
    title: 'Freshman Spring (Semester 2)',
    overview: 'Transitioning to multivariable calculus, electromagnetism, and intermediate programming paradigms.',
    keyFocus: 'Multivariable Math, Electricity & Magnetism, Functional Programming',
    outcomes: [
      'Understand multivariable calculus and vector fields.',
      'Understand electromagnetism concepts.',
      'Develop intermediate programming skills and learn functional programming.',
    ],
    subjects: [
      {
        id: '18-02',
        code: '18.02',
        name: 'Multivariable Calculus',
        difficulty: 4,
        description: 'Calculus of several variables. Vector algebra, partial derivatives, and multiple integrals.',
        priority: 'core',
        concepts: ['Vectors', 'Partial Derivatives', 'Multiple Integrals', 'Stokes Theorem'],
        prerequisites: ['18-01'],
        outcomes: ['Compute partial derivatives', 'Evaluate line and surface integrals'],
        practiceFocus: ['Vector calculus problems'],
        pitfalls: ['Visualizing 3D spaces incorrectly'],
        aiWorldConnection: ['Gradients in multi-dimensional space (crucial for Deep Learning).'],
        projectIdeas: ['Plot 3D vector fields using Python.'],
        chapters: [
          {
            name: 'Vectors and Matrices',
            topics: [
              { name: 'Dot and Cross Products', importance: 'high', subtopics: ['Projections', 'Determinants'] }
            ]
          },
          {
            name: 'Partial Derivatives',
            topics: [
              { name: 'Gradients and Directional Derivatives', importance: 'high', subtopics: ['Chain rule in multivariable'] },
              { name: 'Optimization', importance: 'high', subtopics: ['Lagrange Multipliers'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 18.02', url: 'https://ocw.mit.edu/courses/18-02-multivariable-calculus-fall-2007/', type: 'course' }]
      },
      {
        id: '6-1010',
        code: '6.1010',
        name: 'Fundamentals of Programming',
        difficulty: 3,
        description: 'Introduces fundamental concepts of programming. Emphasizes functional programming and recursive data types.',
        priority: 'core',
        concepts: ['Functional Programming', 'Environment Models', 'Interpreters', 'Object-Oriented Programming'],
        prerequisites: ['6-100a'],
        outcomes: ['Build small interpreters', 'Understand environment semantics'],
        practiceFocus: ['Building Scheme-like interpreters in Python'],
        pitfalls: ['Misunderstanding lexical scoping'],
        aiWorldConnection: ['Symbolic AI, manipulating code as data.'],
        projectIdeas: ['Build a LISP interpreter.'],
        chapters: [
          {
            name: 'Paradigms',
            topics: [
              { name: 'Functional vs OOP', importance: 'high', subtopics: ['Higher order functions', 'Classes and Inheritance'] }
            ]
          },
          {
            name: 'Interpreters',
            topics: [
              { name: 'Evaluation Models', importance: 'high', subtopics: ['Environment diagram', 'Parsing'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.009', url: 'https://ocw.mit.edu/', type: 'course' }]
      }
    ]
  },
  {
    id: 3,
    title: 'Sophomore Fall (Semester 3)',
    overview: 'Dive deep into the mathematics of computer science and lower-level hardware architecture.',
    keyFocus: 'Discrete Math, Logic, Hardware Architecture',
    outcomes: [
      'Write rigorous mathematical proofs.',
      'Understand how computation happens at the transistor and logic gate level.',
    ],
    subjects: [
      {
        id: '6-1200',
        code: '6.1200',
        name: 'Mathematics for Computer Science',
        difficulty: 4,
        description: 'Elementary discrete mathematics for computer science and engineering.',
        priority: 'core',
        concepts: ['Proofs', 'Graph Theory', 'Probability', 'Number Theory'],
        prerequisites: ['18-01'],
        outcomes: ['Construct formal proofs', 'Analyze graphs'],
        practiceFocus: ['Proof writing', 'Counting combinations'],
        pitfalls: ['Lack of rigor in proofs'],
        aiWorldConnection: ['Graph theory used in Graph Neural Networks; probability is the basis of ML.'],
        projectIdeas: ['Write a solver for the Traveling Salesperson Problem on small graphs.'],
        chapters: [
          {
            name: 'Proofs and Structures',
            topics: [
              { name: 'Induction', importance: 'high', subtopics: ['Strong induction', 'Structural induction'] },
              { name: 'Graph Theory', importance: 'high', subtopics: ['Trees', 'Bipartite matching', 'Coloring'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.042J', url: 'https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/', type: 'course' }]
      },
      {
        id: '6-1910',
        code: '6.1910',
        name: 'Computation Structures',
        difficulty: 5,
        description: 'Introduction to the design of digital systems and computer architecture.',
        priority: 'core',
        concepts: ['Logic Gates', 'Combinational Logic', 'Sequential Logic', 'RISC-V', 'Pipelining', 'Caches'],
        prerequisites: ['6-100a'],
        outcomes: ['Design a functional RISC-V CPU', 'Understand memory hierarchies'],
        practiceFocus: ['Hardware description languages (Minispec)', 'Designing circuits'],
        pitfalls: ['Timing violations in circuit design', 'Cache coherency misunderstandings'],
        aiWorldConnection: ['AI accelerators (TPUs, GPUs) rely heavily on advanced computer architecture.'],
        projectIdeas: ['Implement a 5-stage pipelined RISC-V CPU.'],
        chapters: [
          {
            name: 'Digital Circuits',
            topics: [
              { name: 'CMOS and Logic', importance: 'medium', subtopics: ['Transistors', 'Boolean algebra'] },
              { name: 'Sequential Logic', importance: 'high', subtopics: ['Flip-flops', 'Finite State Machines'] }
            ]
          },
          {
            name: 'Architecture',
            topics: [
              { name: 'Instruction Set Architecture', importance: 'high', subtopics: ['RISC-V assembly'] },
              { name: 'Pipelining & Caches', importance: 'high', subtopics: ['Hazards', 'Cache mapping'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.004', url: 'https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/', type: 'course' }]
      }
    ]
  },
  {
    id: 4,
    title: 'Sophomore Spring (Semester 4)',
    overview: 'Core algorithmic thinking and an introduction to low-level software systems.',
    keyFocus: 'Algorithms, Data Structures, System-Level Programming',
    outcomes: [
      'Analyze the time and space complexity of algorithms.',
      'Write performant, memory-safe C and Assembly code.',
    ],
    subjects: [
      {
        id: '6-1210',
        code: '6.1210',
        name: 'Introduction to Algorithms',
        difficulty: 4,
        description: 'Introduction to mathematical modeling of computational problems.',
        priority: 'core',
        concepts: ['Sorting', 'Searching', 'Dynamic Programming', 'Graph Algorithms', 'Hashing'],
        prerequisites: ['6-100a', '6-1200'],
        outcomes: ['Design efficient algorithms', 'Prove algorithmic correctness and complexity'],
        practiceFocus: ['Algorithm design and theoretical analysis', 'Coding implementations'],
        pitfalls: ['Struggling to find the optimal subproblem in Dynamic Programming'],
        aiWorldConnection: ['Efficient algorithms are necessary to process large AI datasets.'],
        projectIdeas: ['Implement A* search for a pathfinding visualizer.'],
        chapters: [
          {
            name: 'Sorting & Trees',
            topics: [
              { name: 'Divide & Conquer', importance: 'high', subtopics: ['Merge Sort', 'Recurrences'] },
              { name: 'Binary Search Trees', importance: 'high', subtopics: ['AVL Trees', 'Red-Black Trees'] }
            ]
          },
          {
            name: 'Graphs & DP',
            topics: [
              { name: 'Graph Traversal', importance: 'high', subtopics: ['BFS', 'DFS', 'Dijkstra', 'Bellman-Ford'] },
              { name: 'Dynamic Programming', importance: 'high', subtopics: ['Memoization', 'Bottom-up DP'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.006', url: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/', type: 'course' }]
      },
      {
        id: '6-1903',
        code: '6.1903',
        name: 'Introduction to Low-level Programming in C and Assembly',
        difficulty: 3,
        description: 'Memory management, pointers, and translating C to assembly.',
        priority: 'core',
        concepts: ['Pointers', 'Memory Allocation (malloc/free)', 'Stack vs Heap', 'x86/RISC-V Assembly'],
        prerequisites: ['6-1910'],
        outcomes: ['Write memory-safe C code', 'Reverse engineer basic assembly'],
        practiceFocus: ['Writing C programs, using valgrind/gdb for debugging'],
        pitfalls: ['Segmentation faults', 'Memory leaks'],
        aiWorldConnection: ['High-performance AI libraries (like PyTorch/TensorFlow backend) are written in C/C++.'],
        projectIdeas: ['Write a custom malloc/free memory allocator.'],
        chapters: [
          {
            name: 'C Programming',
            topics: [
              { name: 'Pointers and Memory', importance: 'high', subtopics: ['Pointer arithmetic', 'Dynamic memory'] },
              { name: 'Structs and Unions', importance: 'medium', subtopics: ['Data alignment', 'Bitfields'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.087', url: 'https://ocw.mit.edu/', type: 'course' }]
      }
    ]
  },
  {
    id: 5,
    title: 'Junior Fall (Semester 5)',
    overview: 'Building complex software systems and understanding system-level design tradeoffs.',
    keyFocus: 'Software Engineering, Systems Design, Complexity Theory',
    outcomes: [
      'Build large, robust, and concurrent software systems.',
      'Design distributed and networked computer systems.',
    ],
    subjects: [
      {
        id: '6-1020',
        code: '6.1020',
        name: 'Software Construction',
        difficulty: 4,
        description: 'Principles of software engineering. Design for safety, bugs, and concurrency.',
        priority: 'core',
        concepts: ['Specs', 'Testing', 'Abstract Data Types', 'Concurrency', 'Thread Safety'],
        prerequisites: ['6-1010'],
        outcomes: ['Write extensive test suites', 'Design safe concurrent systems'],
        practiceFocus: ['Test-driven development in TypeScript/Java'],
        pitfalls: ['Race conditions and deadlocks in concurrent programming'],
        aiWorldConnection: ['Deploying AI models robustly requires strong software engineering.'],
        projectIdeas: ['Build a thread-safe multi-client chat server.'],
        chapters: [
          {
            name: 'Safe Code',
            topics: [
              { name: 'Specifications & Testing', importance: 'high', subtopics: ['Pre/Post-conditions', 'Coverage'] },
              { name: 'Abstract Data Types', importance: 'high', subtopics: ['Rep Invariant', 'Abstraction Function'] }
            ]
          },
          {
            name: 'Concurrency',
            topics: [
              { name: 'Thread Safety', importance: 'high', subtopics: ['Locks', 'Immutability', 'Message Passing'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.031', url: 'https://ocw.mit.edu/', type: 'course' }]
      },
      {
        id: '6-1800',
        code: '6.1800',
        name: 'Computer Systems Engineering',
        difficulty: 5,
        description: 'Design and analysis of computer systems. Networking, distributed systems, operating systems.',
        priority: 'core',
        concepts: ['Naming', 'Client/Server', 'Networking', 'Concurrency', 'Fault Tolerance', 'Security'],
        prerequisites: ['6-1910', '6-1010'],
        outcomes: ['Analyze large-scale system failures', 'Design scalable architectures'],
        practiceFocus: ['Reading complex systems papers, System design projects'],
        pitfalls: ['Underestimating the impact of network latency and partition faults'],
        aiWorldConnection: ['Training massive LLMs requires distributed system architectures.'],
        projectIdeas: ['Design a fault-tolerant distributed file system.'],
        chapters: [
          {
            name: 'Modularity and Networking',
            topics: [
              { name: 'Operating Systems', importance: 'high', subtopics: ['Virtual Memory', 'Threads'] },
              { name: 'Internet Routing', importance: 'high', subtopics: ['BGP', 'TCP/IP Congestion Control'] }
            ]
          },
          {
            name: 'Distributed Systems',
            topics: [
              { name: 'Fault Tolerance', importance: 'high', subtopics: ['Two-Phase Commit', 'Replication'] },
              { name: 'Security', importance: 'medium', subtopics: ['Cryptography', 'Authentication'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.033', url: 'https://ocw.mit.edu/courses/6-033-computer-system-engineering-spring-2018/', type: 'course' }]
      }
    ]
  },
  {
    id: 6,
    title: 'Junior Spring (Semester 6)',
    overview: 'Advanced algorithms and a deep dive into machine learning.',
    keyFocus: 'Advanced Theory, Machine Learning',
    outcomes: [
      'Tackle NP-Hard problems.',
      'Understand the mathematical foundations of modern Machine Learning.',
    ],
    subjects: [
      {
        id: '6-1220',
        code: '6.1220',
        name: 'Design and Analysis of Algorithms',
        difficulty: 5,
        description: 'Advanced algorithms: randomized algorithms, network flow, linear programming, NP-completeness.',
        priority: 'core',
        concepts: ['Network Flow', 'Linear Programming', 'Randomized Algorithms', 'NP-Completeness'],
        prerequisites: ['6-1210'],
        outcomes: ['Formulate problems as Linear Programs', 'Prove NP-Completeness'],
        practiceFocus: ['Theoretical problem sets, reduction proofs'],
        pitfalls: ['Struggling with reduction proofs for NP-Completeness'],
        aiWorldConnection: ['Optimization bounds and heuristics are central to ML training.'],
        projectIdeas: ['Implement the Ford-Fulkerson algorithm for Max-Flow.'],
        chapters: [
          {
            name: 'Optimization',
            topics: [
              { name: 'Network Flow', importance: 'high', subtopics: ['Max-Flow Min-Cut Theorem'] },
              { name: 'Linear Programming', importance: 'high', subtopics: ['Simplex algorithm', 'Duality'] }
            ]
          },
          {
            name: 'Complexity',
            topics: [
              { name: 'NP-Hardness', importance: 'high', subtopics: ['Polynomial-time reductions', 'SAT'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.046J', url: 'https://ocw.mit.edu/courses/6-046j-design-and-analysis-of-algorithms-spring-2015/', type: 'course' }]
      },
      {
        id: '6-3900',
        code: '6.3900',
        name: 'Introduction to Machine Learning',
        difficulty: 4,
        description: 'Principles, models, and algorithms for machine learning. Supervised and unsupervised learning.',
        priority: 'elective',
        concepts: ['Linear Regression', 'Neural Networks', 'SVMs', 'Clustering', 'Reinforcement Learning'],
        prerequisites: ['6-100a', '18-02'],
        outcomes: ['Implement backpropagation', 'Select appropriate ML models for datasets'],
        practiceFocus: ['Coding ML algorithms from scratch in Python'],
        pitfalls: ['Overfitting models to training data', 'Ignoring the curse of dimensionality'],
        aiWorldConnection: ['This IS the foundation of the AI world.'],
        projectIdeas: ['Build a CNN from scratch to classify MNIST digits.'],
        chapters: [
          {
            name: 'Supervised Learning',
            topics: [
              { name: 'Classification', importance: 'high', subtopics: ['Logistic Regression', 'SVM'] },
              { name: 'Deep Learning', importance: 'high', subtopics: ['Feedforward NNs', 'Backpropagation'] }
            ]
          },
          {
            name: 'Unsupervised & RL',
            topics: [
              { name: 'Clustering', importance: 'medium', subtopics: ['K-Means', 'PCA'] },
              { name: 'Reinforcement Learning', importance: 'medium', subtopics: ['Q-Learning', 'MDPs'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.036', url: 'https://ocw.mit.edu/courses/6-036-introduction-to-machine-learning-fall-2020/', type: 'course' }]
      }
    ]
  },
  {
    id: 7,
    title: 'Senior Fall (Semester 7)',
    overview: 'Advanced specialization and implementation of complex, real-world systems.',
    keyFocus: 'Database Systems, Distributed Systems',
    outcomes: [
      'Understand the internals of relational database management systems.',
      'Build robust, scalable distributed systems using consensus algorithms.',
    ],
    subjects: [
      {
        id: '6-5830',
        code: '6.5830',
        name: 'Database Systems',
        difficulty: 4,
        description: 'Internal design of database systems: storage, indexing, query optimization, transaction processing.',
        priority: 'elective',
        concepts: ['B-Trees', 'Query Optimization', 'Transactions', 'Concurrency Control (ACID)', 'Recovery'],
        prerequisites: ['6-1800'],
        outcomes: ['Implement a query compiler', 'Implement ACID compliant transaction managers'],
        practiceFocus: ['Building SimpleDB in Java'],
        pitfalls: ['Deadlocks in concurrency control'],
        aiWorldConnection: ['Vector databases are essential for RAG in modern LLM architectures.'],
        projectIdeas: ['Build a B+ Tree indexing engine.'],
        chapters: [
          {
            name: 'Storage and Execution',
            topics: [
              { name: 'Indexing', importance: 'high', subtopics: ['B+ Trees', 'Hash Indexes'] },
              { name: 'Query Execution', importance: 'high', subtopics: ['Joins', 'Query Plans'] }
            ]
          },
          {
            name: 'Transactions',
            topics: [
              { name: 'Concurrency Control', importance: 'high', subtopics: ['Two-Phase Locking', 'Timestamp Ordering'] },
              { name: 'Crash Recovery', importance: 'high', subtopics: ['Write-Ahead Logging'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.830', url: 'https://ocw.mit.edu/courses/6-830-database-systems-fall-2010/', type: 'course' }]
      },
      {
        id: '6-824',
        code: '6.824',
        name: 'Distributed Systems',
        difficulty: 5,
        description: 'Abstractions and implementation techniques for distributed systems.',
        priority: 'elective',
        concepts: ['RPC', 'Consensus (Raft/Paxos)', 'Replication', 'Distributed Hash Tables'],
        prerequisites: ['6-1800'],
        outcomes: ['Implement Raft consensus', 'Build a distributed key-value store'],
        practiceFocus: ['Writing distributed algorithms in Go'],
        pitfalls: ['Debugging subtle race conditions in distributed environments'],
        aiWorldConnection: ['Distributed training environments rely on cluster consensus and parameter servers.'],
        projectIdeas: ['Implement the Raft consensus algorithm.'],
        chapters: [
          {
            name: 'Core Concepts',
            topics: [
              { name: 'RPC and Threads', importance: 'medium', subtopics: ['Go concurrency'] },
              { name: 'Consensus', importance: 'high', subtopics: ['Raft', 'Paxos'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.824', url: 'https://pdos.csail.mit.edu/6.824/', type: 'course' }]
      }
    ]
  },
  {
    id: 8,
    title: 'Senior Spring (Semester 8)',
    overview: 'Culmination of the degree with cutting-edge topics and capstone/thesis work.',
    keyFocus: 'Robotics, Capstone Project',
    outcomes: [
      'Apply computational principles to physical robotics systems.',
      'Complete a significant independent engineering or research project.',
    ],
    subjects: [
      {
        id: '6-4200',
        code: '6.4200',
        name: 'Robotics: Science and Systems',
        difficulty: 4,
        description: 'Algorithms and systems for modern robotics. Kinematics, planning, and control.',
        priority: 'elective',
        concepts: ['Kinematics', 'Path Planning', 'State Estimation', 'ROS'],
        prerequisites: ['6-3900', '18-02'],
        outcomes: ['Program autonomous robots', 'Implement pathfinding algorithms in physical space'],
        practiceFocus: ['Using ROS (Robot Operating System) with physical or simulated robots'],
        pitfalls: ['Sim-to-real gap (code works in simulation but fails on hardware)'],
        aiWorldConnection: ['Embodied AI and reinforcement learning depend heavily on robotics frameworks.'],
        projectIdeas: ['Program a racecar to autonomously navigate a track using SLAM.'],
        chapters: [
          {
            name: 'Motion and Control',
            topics: [
              { name: 'Kinematics', importance: 'high', subtopics: ['Transformations', 'Odometry'] },
              { name: 'Path Planning', importance: 'high', subtopics: ['RRT', 'A* for physical space'] }
            ]
          },
          {
            name: 'Perception',
            topics: [
              { name: 'State Estimation', importance: 'high', subtopics: ['Kalman Filters', 'Particle Filters'] }
            ]
          }
        ],
        resources: [{ name: 'MIT OCW 6.141', url: 'https://ocw.mit.edu/', type: 'course' }]
      }
    ]
  }
];
