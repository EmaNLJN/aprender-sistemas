fn cuanto_entro(movimientos: &[i32]) -> i32 {
    movimientos.iter().filter(|monto| **monto > 0).sum()
}