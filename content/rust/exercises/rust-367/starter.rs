#[derive(PartialEq)]
enum Pedido {
    Recibido,
    EnHorno { minutos: i32 },
    EnCamino { moto: String },
    Entregado,
}

impl Pedido {
    fn avanzar(self, moto: &str) -> Pedido {
        todo!("¿qué sigue?")
    }
}