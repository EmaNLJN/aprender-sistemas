fn primer_libre(ocupados: &[u64]) -> Option<usize> {
    for i in 0..ocupados.len() {
        if ocupados[i] != u64::MAX {
            return Some(i * 64 + (!ocupados[i]).trailing_zeros() as usize);
        }
    }
    None
}