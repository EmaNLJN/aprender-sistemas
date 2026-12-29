enum Pago {
    Efectivo(i32),
    Tarjeta { monto: i32, cuotas: i32 },
    Fiado,
}

fn cobrar(pago: &Pago) -> i32 {
    match pago {
        Pago::Efectivo(monto) => *monto - *monto / 10,
        Pago::Tarjeta { monto, cuotas } => *monto + (*cuotas - 1) * 100,
        Pago::Fiado => 0,
    }
}