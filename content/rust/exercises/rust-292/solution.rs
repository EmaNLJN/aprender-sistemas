fn mas_parecida(buscada: u64, fotos: &[u64]) -> Option<usize> {
    let mut menos = 65;
    let mut mejor = None;
    for i in 0..fotos.len() {
        let distintos = (buscada ^ fotos[i]).count_ones();
        if distintos < menos {
            menos = distintos;
            mejor = Some(i);
        }
    }
    mejor
}