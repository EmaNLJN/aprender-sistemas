fn donde_entra(ocupado: &[bool], largo: usize) -> Option<usize> {
    let mut seguidos = 0;
    for lugar in 0..ocupado.len() {
        if ocupado[lugar] {
            seguidos = 0;
        } else {
            seguidos = seguidos + 1;
            if seguidos == largo {
                return Some(lugar + 1 - largo);
            }
        }
    }
    None
}