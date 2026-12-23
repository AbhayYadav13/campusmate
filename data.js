/**
 * CampusMate — Sample Student Data
 * --------------------------------------------------------------------------
 * This file provides initial sample data the first time a student opens
 * CampusMate (or when they click "Reset Sample Data" in Settings).
 *
 * Notice how dates are generated relative to "today" so that assignments
 * and exams always look realistic no matter when you run the project.
 */

function offsetDateISO(daysFromToday) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDefaultData() {
  return {
    version: 1,
    theme: "light",
    profile: {
      name: "Aarav Sharma",
      program: "B.Tech CS",
      semester: "Semester 4",
      attendanceTarget: 75,
    },
    subjects: [
      {
        id: "sub-dsa",
        name: "Data Structures & Algorithms",
        code: "CS201",
        color: "blue",
        attended: 26,
        total: 30,
      },
      {
        id: "sub-dbms",
        name: "Database Management Systems",
        code: "CS204",
        color: "emerald",
        attended: 21,
        total: 26,
      },
      {
        id: "sub-os",
        name: "Operating Systems",
        code: "CS207",
        color: "amber",
        attended: 17,
        total: 24,
      },
      {
        id: "sub-cn",
        name: "Computer Networks",
        code: "CS209",
        color: "violet",
        attended: 14,
        total: 22,
      },
      {
        id: "sub-math",
        name: "Discrete Mathematics",
        code: "MA202",
        color: "teal",
        attended: 22,
        total: 24,
      },
    ],
    assignments: [
      {
        id: "asg-1",
        title: "Implement Binary Search Tree & Traversals",
        subject: "Data Structures & Algorithms",
        dueDate: offsetDateISO(2),
        priority: "high",
        notes: "Include insert, delete, inorder, and level-order traversal in C++ or Python.",
        completed: false,
        createdAt: Date.now() - 86400000 * 3,
      },
      {
        id: "asg-2",
        title: "ER Diagram & 3NF Normalization Case Study",
        subject: "Database Management Systems",
        dueDate: offsetDateISO(4),
        priority: "high",
        notes: "Model a college library system and submit PDF on the LMS portal.",
        completed: false,
        createdAt: Date.now() - 86400000 * 2,
      },
      {
        id: "asg-3",
        title: "CPU Scheduling Simulation Report",
        subject: "Operating Systems",
        dueDate: offsetDateISO(6),
        priority: "medium",
        notes: "Compare FCFS, SJF, and Round Robin turnaround times.",
        completed: false,
        createdAt: Date.now() - 86400000 * 1,
      },
      {
        id: "asg-4",
        title: "TCP/IP Subnetting Practice Sheet",
        subject: "Computer Networks",
        dueDate: offsetDateISO(-1),
        priority: "medium",
        notes: "Complete problems 1 through 10 from Chapter 4.",
        completed: false,
        createdAt: Date.now() - 86400000 * 5,
      },
      {
        id: "asg-5",
        title: "Graph Theory Proof Exercises",
        subject: "Discrete Mathematics",
        dueDate: offsetDateISO(-2),
        priority: "low",
        notes: "Handwritten scan already uploaded.",
        completed: true,
        createdAt: Date.now() - 86400000 * 7,
      },
    ],
    timetable: [
      // Monday
      { id: "cls-mon-1", day: "Monday", subject: "Data Structures & Algorithms", type: "Lecture", start: "09:00", end: "10:00", room: "Room B-204", instructor: "Dr. Nair" },
      { id: "cls-mon-2", day: "Monday", subject: "Database Management Systems", type: "Lecture", start: "10:15", end: "11:15", room: "Room B-201", instructor: "Prof. Mehta" },
      { id: "cls-mon-3", day: "Monday", subject: "DSA Lab", type: "Lab", start: "13:30", end: "15:30", room: "Lab C-102", instructor: "Dr. Nair" },
      // Tuesday
      { id: "cls-tue-1", day: "Tuesday", subject: "Operating Systems", type: "Lecture", start: "09:00", end: "10:00", room: "Room A-105", instructor: "Prof. Rao" },
      { id: "cls-tue-2", day: "Tuesday", subject: "Discrete Mathematics", type: "Tutorial", start: "11:00", end: "12:00", room: "Room D-110", instructor: "Dr. Kulkarni" },
      { id: "cls-tue-3", day: "Tuesday", subject: "Computer Networks", type: "Lecture", start: "14:00", end: "15:00", room: "Room B-204", instructor: "Prof. Verma" },
      // Wednesday
      { id: "cls-wed-1", day: "Wednesday", subject: "Database Management Systems", type: "Lecture", start: "09:00", end: "10:00", room: "Room B-201", instructor: "Prof. Mehta" },
      { id: "cls-wed-2", day: "Wednesday", subject: "Data Structures & Algorithms", type: "Lecture", start: "10:15", end: "11:15", room: "Room B-204", instructor: "Dr. Nair" },
      { id: "cls-wed-3", day: "Wednesday", subject: "DBMS SQL Lab", type: "Lab", start: "13:30", end: "15:30", room: "Lab C-105", instructor: "Prof. Mehta" },
      // Thursday
      { id: "cls-thu-1", day: "Thursday", subject: "Computer Networks", type: "Lecture", start: "09:30", end: "10:30", room: "Room B-204", instructor: "Prof. Verma" },
      { id: "cls-thu-2", day: "Thursday", subject: "Operating Systems", type: "Lecture", start: "11:00", end: "12:00", room: "Room A-105", instructor: "Prof. Rao" },
      { id: "cls-thu-3", day: "Thursday", subject: "Tech Seminar", type: "Seminar", start: "14:30", end: "15:30", room: "Auditorium 2", instructor: "Guest Faculty" },
      // Friday
      { id: "cls-fri-1", day: "Friday", subject: "Discrete Mathematics", type: "Lecture", start: "09:00", end: "10:00", room: "Room D-110", instructor: "Dr. Kulkarni" },
      { id: "cls-fri-2", day: "Friday", subject: "Operating Systems", type: "Lab", start: "10:30", end: "12:30", room: "Lab C-101", instructor: "Prof. Rao" },
      { id: "cls-fri-3", day: "Friday", subject: "Data Structures & Algorithms", type: "Tutorial", start: "14:00", end: "15:00", room: "Room B-204", instructor: "Dr. Nair" },
      // Saturday
      { id: "cls-sat-1", day: "Saturday", subject: "Computer Networks", type: "Tutorial", start: "10:00", end: "11:00", room: "Room B-204", instructor: "Prof. Verma" },
      { id: "cls-sat-2", day: "Saturday", subject: "Project Mentorship", type: "Seminar", start: "11:15", end: "12:15", room: "Innovation Lab", instructor: "Dr. Nair" },
    ],
    exams: [
      {
        id: "exm-1",
        title: "Database Management Systems",
        type: "Mid-Term",
        date: offsetDateISO(5),
        time: "09:30",
        room: "Hall A-101",
        syllabus: "ER Modeling, Relational Algebra, SQL Joins, Normalization (1NF–BCNF).",
      },
      {
        id: "exm-2",
        title: "Data Structures & Algorithms",
        type: "Mid-Term",
        date: offsetDateISO(11),
        time: "14:00",
        room: "Hall B-202",
        syllabus: "Linked Lists, Stacks, Queues, Trees, Heaps, and Sorting Algorithms.",
      },
      {
        id: "exm-3",
        title: "Operating Systems",
        type: "Quiz",
        date: offsetDateISO(18),
        time: "10:30",
        room: "Room A-105",
        syllabus: "Process Scheduling, Deadlocks, Semaphores & Synchronization.",
      },
      {
        id: "exm-4",
        title: "Computer Networks",
        type: "Practical",
        date: offsetDateISO(25),
        time: "13:30",
        room: "Lab C-103",
        syllabus: "Socket programming basics, Wireshark packet analysis, Subnetting.",
      },
    ],
  };
}
