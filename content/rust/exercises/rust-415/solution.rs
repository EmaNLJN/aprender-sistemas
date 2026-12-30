fn punta(sigue_a: &[usize], valido: &[bool]) -> usize {
    let mut largos = vec![0; sigue_a.len()];
    largos[0] = 1;
    let mut ganador = 0;
    for bloque in 1..sigue_a.len() {
        let largo_anterior = largos[sigue_a[bloque]];
        if valido[bloque] && largo_anterior > 0 {
            largos[bloque] = largo_anterior + 1;
        }
        if largos[bloque] > largos[ganador] {
            ganador = bloque;
        }
    }
    ganador
}
