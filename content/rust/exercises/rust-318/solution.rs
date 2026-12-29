fn a_quien_sacar(ultima_vez: &[u32]) -> usize {
    let mut elegido = 0;
    for marco in 0..ultima_vez.len() {
        if ultima_vez[marco] < ultima_vez[elegido] {
            elegido = marco;
        }
    }
    elegido
}