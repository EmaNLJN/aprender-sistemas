fn la_mas_barata(renglones: &[u64]) -> usize {
    let mut elegido = 0;
    let mut menos = 4;
    for marco in 0..renglones.len() {
        let mut puntos = 0;
        if renglones[marco] & 32 != 0 {
            puntos = puntos + 2;
        }
        if renglones[marco] & 64 != 0 {
            puntos = puntos + 1;
        }
        if puntos < menos {
            menos = puntos;
            elegido = marco;
        }
    }
    elegido
}