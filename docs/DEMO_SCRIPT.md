# RAID Lab classroom demonstration

**Duration** 4 minutes 30 seconds

| Time | Action and talking point |
| --- | --- |
| 0:00–0:30 | Open the landing page. RAID presents several physical disks as a logical volume. Layout choices determine parallelism, capacity, and what survives a failure. |
| 0:30–1:05 | In Learn RAID, open Striping. Transfer A–H on one disk, then compare with four disks. Open Mirroring, select a disk, fail it, and read from the surviving copy. |
| 1:05–1:40 | Open Understanding parity. Calculate XOR for 1010 and 1100 to get 0110. Hide A and recover it. Hide both inputs and explain why one equation allows several answers. |
| 1:40–2:40 | Open RAID Simulator on RAID 5. Point out rotating P blocks. Fail Disk 1 and read the array. Replace the disk, click Next Step, and inspect the XOR recovery in Live analysis. Play the remaining rebuild. |
| 2:40–3:25 | In Guided mode, launch **RAID 5 · lose two disks** after asking for a prediction. Connect the result to the parity exercise, where one XOR value could recover one missing block. |
| 3:25–4:10 | Run the two RAID 10 scenarios. With disks 1 and 3 offline the pairs retain copies. With disks 1 and 2 offline a whole pair is lost. Increase playback speed as needed. |
| 4:10–4:30 | Summarize the trade-offs. RAID availability, backups, and database transaction recovery solve different problems. |
