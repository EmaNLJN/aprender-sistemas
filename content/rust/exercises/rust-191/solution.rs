fn girar(izquierda: &[usize], derecha: &[usize], baja: usize) -> (Vec<usize>, Vec<usize>) {
    let mut izq = izquierda.to_vec();
    let mut der = derecha.to_vec();
    let sube = der[baja];
    der[baja] = izq[sube];
    izq[sube] = baja;
    (izq, der)
}