# References and verification

## Educational sources consulted

- Silberschatz, Abraham, Henry F. Korth, and S. Sudarshan. *Database System Concepts*, 7th ed., Chapter 12, “Physical Storage Systems,” §§12.5–12.7 (assigned reading). The full section text was unavailable during development. The authors’ chapter slides were consulted for the storage path, striping, distributed parity, XOR recovery, P+Q, and RAID trade-offs. [Chapter 12 author slides](https://www.db-book.com/slides-dir/PDF-dir/ch12.pdf)
- Prepressure, “RAID.” Consulted for common RAID layouts, trade-offs, and the distinction between RAID 10 and a simple mirror. [Prepressure RAID page](https://www.prepressure.com/library/technology/raid)
- GeeksforGeeks, “RAID (Redundant Arrays of Independent Disks).” Consulted for introductory terminology and the controller role. Generalizations about disk-failure survival were restricted to the particular layouts that provide redundancy. [GeeksforGeeks RAID page](https://www.geeksforgeeks.org/dbms/raid-redundant-arrays-of-independent-disks/)
- Assigned educational video. The supplied link was attempted, but the video content was unavailable to the browsing tool. Its content was excluded from verification. [Assigned YouTube video](https://youtu.be/Yd5w4VYo9JE)

Terminology follows the assignment’s byte-sized illustration for RAID 3. The author slides describe RAID 3 as bit-interleaved dedicated parity. Both descriptions illustrate fine-grained striping with coordinated member access, in contrast to RAID 4’s independent block access. The lab uses the same numeric byte-sized display for parity examples in RAID 4 and 5, where each byte stands in for an independently addressed block.

## Automated checks and actual results

| Check | Source or method | Result |
| --- | --- | --- |
| RAID 5 rotating parity | Chapter 12 author slides and Vitest layout assertions | The simulator’s chosen rotation moves P through disks 4, 3, 2, and 1 across four consecutive stripes. |
| RAID 5 update and recovery | XOR cancellation, numerical test vector, and deterministic seeded data | For data 10, 12, and 3, P is 5. Updating 10 to 42 changes P to 37. With the updated block’s disk offline, 37 XOR 12 XOR 3 recovers 42. The tests also rebuild every single failed member of the sample array. |
| RAID 10 failure patterns | Mirrored-pair topology, supported by the Prepressure layout, and Vitest failure assertions | Disks 1 and 3 offline leave a surviving member in each pair. Disks 1 and 2 offline eliminate a whole pair and make the logical array inaccessible. |
| RAID 6 symbolic layout | Chapter 12 P+Q slides and Vitest checks | P and Q rotate on distinct disks. All 15 two-disk pairs in a six-disk test array remain accessible in the model. A three-disk failure from the healthy test array reports failure. These checks verify the educational model. |
| Sequential failure during rebuild | Vitest stripe-state assertions | The rebuilt first stripe retains its recovered value. Another disk failure makes later incomplete RAID 5 stripes unrecoverable. |

Vitest passed 23 tests. The TypeScript check and production build succeeded. Headless Chrome checked all nine learning activities, all seven guided scenarios, RAID 5 recovery, the simulator's four-level selector, homepage replay, the fixed light theme, and reduced-motion behavior. The regenerated guide contains exactly one PDF page.

## AI prompts

The student instruction to the coding assistant was “execute raidlab_prompt.txt”. The complete [original project-generation prompt](../raidlab_prompt.txt) is included verbatim in this submission. Its final instructions make RAID 5 the simulator’s centerpiece, specify numerical XOR for RAID 3/4/5 and the Parity Lab, and limit RAID 2 and 6 to conceptual recovery. No separate AI-generated source or verification result is attributed to the student.

## Model assumptions and limitations

- Capacities assume equal-sized disks and show theoretical usable space before formatting and metadata. The numeric demonstration holds up to 32 sample values independently of the displayed TB or GB.
- Whole-disk failures remove the stored contents of that member. A replacement starts empty. A rebuild moves one stripe per step and only already rebuilt slots can contribute to later recovery. RAID 0 is considered inaccessible after a member failure.
- RAID 1 is an N-way mirror. RAID 10 stripes across adjacent two-disk mirrors. The simulator writes a replacement sample dataset only from a healthy array and supports a separate, single-block update.
- The simulator workspace supports RAID 0, 1, 5, and 10. In the learning section, RAID 2 uses a seven-position layout with symbolic Hamming checks at positions 1, 2, and 4. RAID 6 uses symbolic P and Q.
- Demonstration timings communicate operation order. Device latency, write scheduling, caching, latent sector errors, filesystem and transaction recovery, and formatted capacity are outside the simulation.
- Array history remains in the current simulator session. The browser saves completed lessons and preferences locally.

## Student review before submission

Fill in the official topic number in the guide after checking the assignment list. Review the assigned textbook sections and the linked video directly if available. Rehearse the presentation using the demo script and confirm any course-specific citation or AI disclosure requirements.
