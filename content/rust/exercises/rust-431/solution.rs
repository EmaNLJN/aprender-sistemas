fn luces(n: u64) -> u64 {
    let numeros = n + 1;
    let mut total = 0;
    let mut mitad = 1;
    while mitad <= n {
        let ciclo = mitad * 2;
        total += numeros / ciclo * mitad;
        total += (numeros % ciclo).saturating_sub(mitad);
        mitad = ciclo;
    }
    total
}
