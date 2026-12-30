fn espera_mas_larga(temperaturas: &[i32]) -> usize {
    let mut esperan: Vec<usize> = Vec::new();
    let mut mas_larga = 0;
    for hoy in 0..temperaturas.len() {
        while let Some(&dia) = esperan.last() {
            if temperaturas[dia] >= temperaturas[hoy] {
                break;
            }
            esperan.pop();
            mas_larga = mas_larga.max(hoy - dia);
        }
        esperan.push(hoy);
    }
    mas_larga
}
