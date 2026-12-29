fn torta(pedido: usize) -> usize {
    let mut medida = 1;
    while medida < pedido {
        medida = medida * 2;
    }
    medida
}

fn sobra(pedido: usize) -> usize {
    torta(pedido) - pedido
}