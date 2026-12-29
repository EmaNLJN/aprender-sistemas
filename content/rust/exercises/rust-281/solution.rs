fn trabado(espera_a: &[Option<usize>], programa: usize) -> bool {
    let mut actual = programa;
    for _ in 0..espera_a.len() {
        if let Some(otro) = espera_a[actual] {
            actual = otro;
        } else {
            return false;
        }
    }
    true
}