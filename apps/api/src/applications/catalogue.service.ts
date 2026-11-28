import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Edition } from '../config/edition';
import { ApplicantEntity } from './applicant.entity';
import type { ApplicantView, ProductView } from './application.types';
import { toApplicantView, toProductView } from './application.views';
import { ProductEntity } from './product.entity';

/** What an application can be made from: the products and the applicants. */
@Injectable()
export class CatalogueService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly products: Repository<ProductEntity>,
    @InjectRepository(ApplicantEntity)
    private readonly applicants: Repository<ApplicantEntity>,
    private readonly edition: Edition,
  ) {}

  async listProducts(): Promise<ProductView[]> {
    const products = await this.products.find({ order: { code: 'ASC' } });
    return products.map(toProductView);
  }

  async listApplicants(): Promise<ApplicantView[]> {
    const applicants = await this.applicants.find({
      order: { reference: 'ASC' },
    });
    return applicants.map((applicant) =>
      toApplicantView(applicant, this.edition.hasBorrowerJourney),
    );
  }
}
