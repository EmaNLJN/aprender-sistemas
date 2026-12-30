fn donde_queda(ordenes: &[(u8, u64)]) -> u64 {
    const DIVISOR: u64 = 1_000_000_007;
    let mut abiertos: Vec<(u64, u64)> = Vec::new();
    let mut total = 0;
    for &(orden, n) in ordenes {
        if orden == 1 {
            total = (total + n) % DIVISOR;
        } else if orden == 2 {
            abiertos.push((total, n));
            total = 0;
        } else {
            let (antes, veces) = abiertos.pop().unwrap();
            total = (antes + total * veces) % DIVISOR;
        }
    }
    total
}
