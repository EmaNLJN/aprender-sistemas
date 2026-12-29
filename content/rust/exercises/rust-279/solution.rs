fn proximo_listo(listos: &[bool], actual: usize) -> Option<usize> {
    for paso in 1..listos.len() + 1 {
        let candidato = (actual + paso) % listos.len();
        if listos[candidato] {
            return Some(candidato);
        }
    }
    None
}