fn pedir_marco(usados: &mut [u32]) -> Option<usize> {
    for i in 0..usados.len() {
        let mut peso = 1;
        for cable in 0..8 {
            if usados[i] / peso % 2 == 0 {
                usados[i] = usados[i] + peso;
                return Some(i * 8 + cable);
            }
            peso = peso * 2;
        }
    }
    None
}