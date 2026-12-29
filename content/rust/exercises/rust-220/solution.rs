fn cobrar(saldo: &mut i32, precio: i32) -> bool {
    if *saldo >= precio {
        *saldo = *saldo - precio;
        true
    } else {
        false
    }
}