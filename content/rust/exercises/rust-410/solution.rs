fn varillas_torcidas(izquierda: &[usize], derecha: &[usize]) -> usize {
    let mut altura = vec![0usize; izquierda.len()];
    let mut torcidas = 0;
    for varilla in (1..izquierda.len()).rev() {
        let de_izquierda = altura[izquierda[varilla]];
        let de_derecha = altura[derecha[varilla]];
        if de_izquierda.abs_diff(de_derecha) > 1 {
            torcidas += 1;
        }
        altura[varilla] = 1 + de_izquierda.max(de_derecha);
    }
    torcidas
}
