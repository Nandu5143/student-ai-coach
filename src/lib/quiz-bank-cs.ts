import type { QuestionDifficulty } from "@prisma/client";

export type CsBankQuestion = {
  prompt: string;
  options: string[];
  correctIndex: number;
  topicTag: string;
  difficulty: QuestionDifficulty;
};

function q(
  prompt: string,
  options: string[],
  correctIndex: number,
  topicTag: string,
  difficulty: QuestionDifficulty,
): CsBankQuestion {
  return { prompt, options, correctIndex, topicTag, difficulty };
}

export const JAVA_BY_TOPIC: Record<string, CsBankQuestion[]> = {
  Basics: [
    q("What is the entry point method in a Java application?", ["start()", "main()", "run()", "init()"], 1, "Basics", "EASY"),
    q("Which keyword declares an immutable binding for a reference?", ["final", "static", "const", "sealed"], 0, "Basics", "EASY"),
    q("int x = 7 / 2; What is x?", ["3", "3.5", "2", "4"], 0, "Basics", "MEDIUM"),
    q("Which is NOT a primitive type in Java?", ["int", "boolean", "String", "char"], 2, "Basics", "MEDIUM"),
    q("What does JVM stand for?", ["Java Variable Machine", "Java Virtual Machine", "Just Virtual Memory", "Joint Version Manager"], 1, "Basics", "EASY"),
  ],
  OOP: [
    q("Encapsulation is best described as:", ["Hiding implementation details behind a controlled interface", "Allowing multiple class inheritance", "Avoiding all methods", "Using only static fields"], 0, "OOP", "EASY"),
    q("A class that cannot be instantiated directly is typically:", ["final", "abstract", "static", "volatile"], 1, "OOP", "MEDIUM"),
    q("Java allows a class to implement:", ["multiple interfaces", "multiple classes", "only one interface", "no interfaces"], 0, "OOP", "MEDIUM"),
    q("Runtime polymorphism with overridden methods uses:", ["static binding", "dynamic method dispatch", "macro expansion", "inline only"], 1, "OOP", "HARD"),
    q("@Override mainly helps with:", ["thread safety", "compiler-checked method overriding", "serialization", "memory layout"], 1, "OOP", "MEDIUM"),
  ],
  Loops: [
    q("How many iterations: `for (int i=0; i<3; i++)`?", ["2", "3", "4", "0"], 1, "Loops", "EASY"),
    q("Which loop checks the condition after the first iteration?", ["for", "while", "do-while", "enhanced for"], 2, "Loops", "MEDIUM"),
    q("By default, `break` exits:", ["all nested loops", "the innermost loop", "the program", "only switch"], 1, "Loops", "MEDIUM"),
    q("Enhanced for-loop works on arrays and:", ["int primitives alone", "Iterable implementations", "only ArrayList", "maps directly"], 1, "Loops", "MEDIUM"),
  ],
  Arrays: [
    q("Array indices in Java start at:", ["0", "1", "-1", "configurable"], 0, "Arrays", "EASY"),
    q("The length of array `a` is:", ["a.length", "a.size()", "len(a)", "length(a)"], 0, "Arrays", "EASY"),
    q("A jagged 2D int array is declared as:", ["int[][] m", "int[,] m", "matrix<int> m", "int[2] m"], 0, "Arrays", "MEDIUM"),
    q("Arrays.binarySearch requires:", ["unsorted array", "sorted array", "only doubles", "linked structure"], 1, "Arrays", "HARD"),
  ],
};

export const DBMS_BY_TOPIC: Record<string, CsBankQuestion[]> = {
  "Relational model": [
    q("A primary key:", ["may be null", "uniquely identifies rows", "must be a string", "is optional"], 1, "Relational model", "EASY"),
    q("A foreign key references:", ["always a view", "a key in another table", "indexes only", "temporary tables only"], 1, "Relational model", "MEDIUM"),
    q("A relation in the relational model is best modeled as:", ["a graph edge list", "a table of tuples", "a file stream", "a semaphore"], 1, "Relational model", "MEDIUM"),
  ],
  SQL: [
    q("Which clause filters rows before grouping?", ["HAVING", "WHERE", "GROUP BY", "ORDER BY"], 1, "SQL", "EASY"),
    q("INNER JOIN returns:", ["all rows from left", "rows matching join predicate in both sides", "cartesian product always", "only nulls"], 1, "SQL", "MEDIUM"),
    q("HAVING applies to:", ["individual rows", "groups after GROUP BY", "indexes", "constraints"], 1, "SQL", "MEDIUM"),
    q("COUNT(*) counts:", ["only non-null primary keys", "all rows in the group", "distinct indexes", "columns only"], 1, "SQL", "MEDIUM"),
  ],
  Normalization: [
    q("First normal form removes:", ["repeating groups / multi-valued columns in one cell", "foreign keys", "indexes", "views"], 0, "Normalization", "MEDIUM"),
    q("Third normal form removes:", ["only duplicate table names", "transitive dependence of non-key attributes on the key", "primary keys", "NULL"], 1, "Normalization", "HARD"),
  ],
  Transactions: [
    q("In ACID, 'A' is:", ["Atomicity", "Availability", "Abstraction", "Allocation"], 0, "Transactions", "EASY"),
    q("Two-phase locking helps provide:", ["eventual consistency only", "serializable schedules (with correct rules)", "infinite throughput", "schema migration"], 1, "Transactions", "HARD"),
  ],
};

export const OS_BY_TOPIC: Record<string, CsBankQuestion[]> = {
  Processes: [
    q("A process is best described as:", ["a lightweight thread only", "a program in execution with its own address space", "a file on disk", "a kernel module only"], 1, "Processes", "EASY"),
    q("fork() in Unix typically creates:", ["a thread in the same address space", "a child process", "a pipe only", "a mutex"], 1, "Processes", "MEDIUM"),
    q("zombie process means:", ["high CPU usage", "child exited but parent has not reaped", "blocked on I/O always", "using GPU"], 1, "Processes", "HARD"),
  ],
  Memory: [
    q("Virtual memory allows:", ["only physical RAM use", "address spaces larger than physical RAM", "no paging", "diskless systems only"], 1, "Memory", "MEDIUM"),
    q("TLB is used to:", ["schedule threads", "cache page table translations", "encrypt pages", "compress RAM"], 1, "Memory", "HARD"),
  ],
  Scheduling: [
    q("Preemptive scheduling can:", ["never switch processes", "forcibly switch processes on interrupts/time slices", "only run one job to completion", "ignore priorities"], 1, "Scheduling", "MEDIUM"),
    q("Round-robin uses:", ["static priority only", "time quantum per ready task", "only FIFO forever", "priority inversion by default"], 1, "Scheduling", "MEDIUM"),
  ],
  "File systems": [
    q("inode typically stores (conceptually):", ["process PCB only", "metadata about a file; blocks may be indirect", "CPU registers", "network routes"], 1, "File systems", "HARD"),
    q("A directory is:", ["always a flat bitmap", "a mapping of names to file identifiers", "only a symlink", "RAM-only"], 1, "File systems", "MEDIUM"),
  ],
};

export const CN_BY_TOPIC: Record<string, CsBankQuestion[]> = {
  "OSI / TCP-IP": [
    q("HTTP is usually associated with which layer in TCP/IP view?", ["Application", "Transport", "Network link", "Physical"], 0, "OSI / TCP-IP", "EASY"),
    q("TCP is:", ["connectionless", "connection-oriented, reliable byte stream", "datalink only", "physical encoding"], 1, "OSI / TCP-IP", "MEDIUM"),
  ],
  "IP addressing": [
    q("IPv4 address size:", ["32 bits", "128 bits always", "16 bits", "64 bits"], 0, "IP addressing", "EASY"),
    q("NAT primarily:", ["replaces DNS", "maps private addresses to public at a boundary", "encrypts packets", "replaces TCP"], 1, "IP addressing", "MEDIUM"),
  ],
  Routing: [
    q("A router forwards packets based on:", ["only MAC addresses", "layer 3 destination and routing table", "application payload", "HTTP headers only"], 1, "Routing", "MEDIUM"),
    q("Distance-vector protocols:", ["never converge", "exchange summaries with neighbors", "require global link-state only", "work only on Wi-Fi"], 1, "Routing", "HARD"),
  ],
  "HTTP & DNS": [
    q("DNS resolves:", ["IP to MAC only", "human-readable names to resources such as IP addresses", "TCP ports", "TLS keys"], 1, "HTTP & DNS", "EASY"),
    q("HTTP 301 means:", ["Not Found", "Moved Permanently", "Server Error", "Unauthorized"], 1, "HTTP & DNS", "MEDIUM"),
  ],
};

export const CS_BANK_BY_SUBJECT: Record<string, Record<string, CsBankQuestion[]>> = {
  Java: JAVA_BY_TOPIC,
  DBMS: DBMS_BY_TOPIC,
  "Operating Systems": OS_BY_TOPIC,
  "Computer Networks": CN_BY_TOPIC,
};
