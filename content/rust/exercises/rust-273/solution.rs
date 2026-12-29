fn atender_pedido(numero: u32, dato: u32, tics: u32) -> Option<u32> {
    match numero {
        1 => Some(dato),
        2 => Some(tics),
        3 => Some(tics + dato),
        _ => None,
    }
}