<?php

namespace App\Auth;

enum Delivery: string
{
    case Link = 'link';
    case Email = 'email';
}
