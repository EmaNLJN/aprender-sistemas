fn dijeron_no(tickets: &[i32], buscado: i32) -> usize {
    let mut cuenta = 0;
    while cuenta < tickets.len() && tickets[cuenta] != buscado {
        cuenta = cuenta + 1;
    }
    cuenta
}