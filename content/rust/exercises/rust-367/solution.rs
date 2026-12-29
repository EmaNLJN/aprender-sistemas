#[derive(PartialEq)]
enum Pedido {
    Recibido,
    EnHorno { minutos: i32 },
    EnCamino { moto: String },
    Entregado,
}

impl Pedido {
    fn avanzar(self, moto: &str) -> Pedido {
        match self {
            Pedido::Recibido => Pedido::EnHorno { minutos: 0 },
            Pedido::EnHorno { minutos } if minutos >= 20 => Pedido::EnCamino { moto: moto.to_string() },
            Pedido::EnHorno { minutos } => Pedido::EnHorno { minutos: minutos + 10 },
            Pedido::EnCamino { .. } => Pedido::Entregado,
            Pedido::Entregado => Pedido::Entregado,
        }
    }
}