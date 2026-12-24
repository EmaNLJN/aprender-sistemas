# Filter of the mysqlbinlog output that docker/restore.sh replays. It needs -v skip="<ephemeral tables>" and
# -v last=<file for the time of the last event>.
# The ephemeral tables come back empty, so the changes of the binary log to their rows find nothing and would stop
# the replay. A BINLOG statement that only touches them is dropped; the rest is applied strictly, because
# mysqlbinlog --idempotent would hide an error in a table that matters. A foreign key cascade is logged in the same
# statement as the row that caused it (users and sessions): only such mixed statements are applied tolerating a
# missing row, at the cost of also tolerating one of the other tables of that statement.
function broken(why) {
  print "binlog: " why ": la salida de mysqlbinlog no tiene la forma esperada" > "/dev/stderr"
  failed = 1
  exit 1
}
/Table_map: `[^`]*`\.`[^`]*` mapped/ {
  split($0, part, "`")
  if (index(" " skip " ", " " part[4] " ")) ephemeral = 1; else other = 1
}
/^#[0-9][0-9][0-9][0-9][0-9][0-9] +[0-9:]+ server id/ { day = substr($1, 2); hour = $2 }
/^SET @@SESSION.GTID_NEXT= \047[0-9a-f]/ { transactions++ }
/^BINLOG \047/ {
  if (inside) broken("un bloque BINLOG empieza dentro de otro")
  inside = 1
  drop = ephemeral && !other
  mixed = ephemeral && other
  ephemeral = 0
  other = 0
  if (mixed) print "SET @@SESSION.RBR_EXEC_MODE=IDEMPOTENT/*!*/;"
}
inside {
  if (!drop) print
  if ($0 ~ /^\047\/\*!\*\/;/) {
    inside = 0
    if (mixed) print "SET @@SESSION.RBR_EXEC_MODE=STRICT/*!*/;"
  }
  next
}
{ print }
END {
  if (failed) exit 1
  if (inside) broken("un bloque BINLOG quedó sin cerrar")
  if (length(hour) == 7) hour = "0" hour
  if (day != "") printf "20%s-%s-%s %s\n", substr(day, 1, 2), substr(day, 3, 2), substr(day, 5, 2), hour > last
  print transactions + 0 > (last ".transactions")
}
