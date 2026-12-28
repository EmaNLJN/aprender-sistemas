fn bajar_en(numeros: &[i32], expreso: &[usize], buscado: i32) -> usize {
    let mut i = 0;
    while i + 1 < expreso.len() && numeros[expreso[i + 1]] <= buscado {
        i = i + 1;
    }
    expreso[i]
}