fn vale(izquierda: &[usize], derecha: &[usize], roja: &[bool]) -> bool {
    let mut negras = vec![0; roja.len()];
    let mut cumple = true;
    let mut i = roja.len();
    while i > 1 {
        i = i - 1;
        let a = izquierda[i];
        let b = derecha[i];
        todo!("las dos reglas");
        negras[i] = negras[a];
        if !roja[i] {
            negras[i] = negras[i] + 1;
        }
    }
    cumple
}