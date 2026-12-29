enum Pago {
    Efectivo(i32),
    Tarjeta { monto: i32, cuotas: i32 },
    Fiado,
}

fn cobrar(pago: &Pago) -> i32 {
    todo!("cada opción, con sus datos")
}