fn correr(fila: &mut [i32], lugares: usize) {
    if fila.is_empty() {
        return;
    }
    let pasan = lugares % fila.len();
    // Dar vuelta todo pone a los que pasan adelante; después se endereza cada parte.
    fila.reverse();
    fila[..pasan].reverse();
    fila[pasan..].reverse();
}
